<?php

namespace App\Providers;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Actions\Fortify\UpdateUserPassword;
use App\Http\Middleware\ForgetStaleTwoFactorChallenge;
use App\Models\User;
use App\Services\Auth\SingleUseTwoFactorProvider;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Contracts\FailedPasswordResetResponse as FailedPasswordResetResponseContract;
use Laravel\Fortify\Contracts\RegisterResponse;
use Laravel\Fortify\Contracts\TwoFactorAuthenticationProvider;
use Laravel\Fortify\Events\TwoFactorAuthenticationChallenged;
use Laravel\Fortify\Fortify;
use Laravel\Fortify\Http\Responses\FailedPasswordResetResponse;

/**
 * Fortify handles the auth actions (create user, passwords, 2FA provider).
 * Space is the only UI, so Fortify does not render Blade views. The API
 * endpoints in Api\AuthController use these actions and hand out Sanctum tokens.
 */
class FortifyServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        $this->app->instance(RegisterResponse::class, new class implements RegisterResponse
        {
            public function toResponse($request)
            {
                return redirect()->away(space_url('/'));
            }
        });

        $this->app->singleton(TwoFactorAuthenticationProvider::class, SingleUseTwoFactorProvider::class);

        // The broker reports an unknown address and a wrong token separately. Answer both alike,
        // so that the reset form does not reveal which addresses have an account.
        $this->app->bind(
            FailedPasswordResetResponseContract::class,
            fn () => new FailedPasswordResetResponse(Password::INVALID_TOKEN)
        );
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Fortify::createUsersUsing(CreateNewUser::class);
        Fortify::authenticateUsing(function (Request $request) {
            $email = strtolower($request->email);
            $user = User::where('email', $email)->with('teams')->first();
            if (
                $user &&
                Hash::check($request->password, $user->password)
            ) {
                $user->updated_at = now();
                $user->save();

                $team = $user->resolveStoredTeam();
                if (! $team && $user->teams->isEmpty()) {
                    $team = $user->recreate_personal_team();
                }
                if ($team) {
                    session(['currentTeam' => $team]);
                }

                return $user;
            }
        });
        Fortify::resetUserPasswordsUsing(ResetUserPassword::class);
        Fortify::updateUserPasswordsUsing(UpdateUserPassword::class);

        // The password confirmation shares the limit on wrong guesses with the other checks of the current password.
        Fortify::confirmPasswordsUsing(function (User $user, ?string $password): bool {
            if ($throttleMessage = currentUserPasswordThrottleMessage()) {
                throw ValidationException::withMessages(['password' => $throttleMessage])->status(429);
            }

            return checkCurrentUserPassword($password);
        });

        // Password and OAuth logins both dispatch this event when they open a challenge.
        // ForgetStaleTwoFactorChallenge ends the challenge when the password changes.
        Event::listen(TwoFactorAuthenticationChallenged::class, function (TwoFactorAuthenticationChallenged $event): void {
            session()->put('login.password_hash', ForgetStaleTwoFactorChallenge::passwordHash($event->user));
        });
    }
}
