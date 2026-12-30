<?php

namespace App\Http\Controllers\Api;

use App\Actions\Fortify\CreateNewUser;
use App\Actions\Fortify\ResetUserPassword;
use App\Http\Controllers\Controller;
use App\Models\Team;
use App\Models\User;
use App\Support\SpacePlans;
use App\Support\SpaceProfile;
use App\Support\SpaceSocialAuth;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Laravel\Fortify\Fortify;

/**
 * Token auth for the Space frontend. A signed-in Space session is a Sanctum token
 * with the same team and abilities the user has. The token stays in an http-only
 * cookie on the Space server; this API never sees that cookie.
 */
class AuthController extends Controller
{
    /**
     * Public settings the Space login page needs to show the right form.
     */
    public function config(): JsonResponse
    {
        $settings = instanceSettings();

        return response()->json([
            'name' => config('app.name'),
            'version' => config('constants.coolify.version'),
            'has_users' => User::query()->exists(),
            // Space accounts are self-serve on this hosting platform.
            'registration_enabled' => true,
            'two_factor_required' => (bool) ($settings->is_two_factor_required ?? false),
            'social' => SpaceSocialAuth::options(),
        ]);
    }

    public function login(Request $request): JsonResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'string', 'email'],
            'password' => ['required', 'string'],
        ]);

        $email = Str::lower($credentials['email']);
        $user = User::query()->where('email', $email)->first();

        if (! $user || ! Hash::check($credentials['password'], $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['These credentials do not match our records.'],
            ]);
        }

        if (filled($user->space_suspended_at)) {
            return response()->json([
                'message' => 'This account is suspended. Contact support to restore it.',
            ], 403);
        }

        if (filled($user->two_factor_confirmed_at)) {
            return response()->json([
                'message' => 'Two-factor authentication is enabled for this account. Turn it off to sign in here.',
            ], 422);
        }

        $team = $this->teamFor($user);
        $user->forceFill(['updated_at' => now()])->save();
        if ($user->id !== 0) {
            SpaceProfile::touch($user);
        }
        $this->ensureApiAccess();

        return response()->json($this->sessionPayload($user, $team));
    }

    public function register(Request $request): JsonResponse
    {
        $user = app(CreateNewUser::class)->create($request->all(), ignoreRegistrationSetting: true);
        $user->refresh();
        $user->load('teams');

        // Each Space customer gets a personal team. The platform server stays
        // shared through an explicit policy, so customers never see each other.
        if ($user->id !== 0 && blank($user->space_plan)) {
            $user->forceFill(['space_plan' => 'free'])->save();
        }
        $user->load('teams');
        $team = $this->teamFor($user);

        $this->ensureApiAccess();

        return response()->json($this->sessionPayload($user, $team), 201);
    }

    public function logout(Request $request): JsonResponse
    {
        $token = $request->user()?->currentAccessToken();
        if ($token && method_exists($token, 'delete')) {
            $token->delete();
        }

        return response()->json(['message' => 'Signed out.']);
    }

    public function forgotPassword(Request $request): JsonResponse
    {
        if (! is_transactional_emails_enabled()) {
            return response()->json(['message' => 'Transactional emails are not active.'], 400);
        }

        $type = set_transanctional_email_settings();
        if (blank($type)) {
            return response()->json(['message' => 'Transactional emails are not active.'], 400);
        }

        $data = $request->validate([
            Fortify::email() => ['required', 'string', 'email'],
        ]);

        $credentials = [Fortify::email() => Str::lower($data[Fortify::email()])];

        // Answer the same for every address, and send the link from the queue,
        // so that the status, the duration, and a mail error do not reveal which addresses have an account.
        dispatch(function () use ($credentials): void {
            Password::broker(config('fortify.passwords'))->sendResetLink($credentials);
        });

        return response()->json(['message' => 'If an account exists for that email, a password reset link is on its way.']);
    }

    public function resetPassword(Request $request): JsonResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            Fortify::email() => ['required', 'string', 'email'],
            'password' => ['required', 'string', 'confirmed'],
        ]);

        $status = Password::broker(config('fortify.passwords'))->reset(
            [
                Fortify::email() => Str::lower((string) $request->input(Fortify::email())),
                'password' => (string) $request->input('password'),
                'password_confirmation' => (string) $request->input('password_confirmation'),
                'token' => (string) $request->input('token'),
            ],
            function (User $user) use ($request): void {
                app(ResetUserPassword::class)->reset($user, [
                    'password' => (string) $request->input('password'),
                    'password_confirmation' => (string) $request->input('password_confirmation'),
                ]);

                event(new PasswordReset($user));
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            throw ValidationException::withMessages([
                Fortify::email() => [__($status)],
            ]);
        }

        return response()->json(['message' => 'Your password was reset. You can sign in now.']);
    }

    /**
     * Space reads and writes everything through the REST API. It is the only UI,
     * so an instance that signs in through Space must have API access turned on.
     */
    private function ensureApiAccess(): void
    {
        if (isCloud()) {
            return;
        }

        $settings = instanceSettings();
        if ($settings->is_api_enabled === false) {
            $settings->update(['is_api_enabled' => true]);
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function socialSession(User $user): array
    {
        $this->ensureApiAccess();

        return $this->sessionPayload($user, $this->teamFor($user));
    }

    private function teamFor(User $user): Team
    {
        $user->loadMissing('teams');
        $team = $user->resolveStoredTeam();

        if ($user->id !== 0 && (! $team || (int) $team->id === 0)) {
            $personal = $user->teams->first(fn (Team $candidate) => (int) $candidate->id !== 0 && (bool) $candidate->personal_team)
                ?? $user->teams->first(fn (Team $candidate) => (int) $candidate->id !== 0);
            $team = $personal ?? $user->recreate_personal_team();
            $user->forceFill(['current_team_id' => $team->id])->save();
            $user->load('teams');
        }

        if (! $team) {
            $team = $user->recreate_personal_team();
            $user->load('teams');
        }

        return $team;
    }

    /**
     * @return array<string, mixed>
     */
    private function sessionPayload(User $user, Team $team): array
    {
        $abilities = ['read', 'write', 'deploy', 'delete', 'read:sensitive'];
        if ($user->isAdminOfTeam($team->id) || $user->id === 0) {
            $abilities[] = 'write:sensitive';
        }

        $token = $user->createToken('space', $abilities, null, $team->id)->plainTextToken;

        return [
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'is_root' => $user->id === 0,
                'is_admin' => $user->canAccessSystemResources(),
                'plan' => SpacePlans::forUser($user),
            ],
            'team' => [
                'id' => $team->id,
                'name' => $team->name,
                'uuid' => $team->uuid,
            ],
        ];
    }
}
