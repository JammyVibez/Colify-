<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use App\Support\SpaceProfile;
use App\Support\SpaceSocialAuth;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;
use RuntimeException;

/**
 * Sign in and sign up with Google, GitHub, or Bitbucket. The provider redirects
 * back to this API, which creates a short-lived one-time code. The Space server
 * exchanges that code for a Sanctum token and sets its http-only cookie.
 */
class SpaceSocialController extends Controller
{
    public function providers(): JsonResponse
    {
        return response()->json(['providers' => SpaceSocialAuth::options()]);
    }

    public function redirect(Request $request, string $provider): RedirectResponse
    {
        if (! in_array($provider, SpaceSocialAuth::PROVIDERS, true)) {
            return $this->socialError('github', 'That sign-in provider is not supported.', '/login');
        }

        $returnTo = $request->query('from') === 'register' ? '/register' : '/login';

        if (! SpaceSocialAuth::enabled($provider)) {
            return $this->socialError($provider, $this->notConfiguredMessage($provider), $returnTo);
        }

        $credentials = SpaceSocialAuth::credentials($provider);
        $state = ($provider === 'github' ? 'login-' : '').Str::random(48);
        $pending = ['provider' => $provider, 'return_to' => $returnTo];
        $cacheKey = $provider === 'github'
            ? 'space:social:login:github:'.$state
            : 'space:social:state:'.$state;
        Cache::put($cacheKey, $pending, now()->addMinutes(10));

        $query = match ($provider) {
            'github' => [
                'client_id' => $credentials['client_id'],
                'redirect_uri' => $credentials['redirect_uri'],
                'scope' => $credentials['scopes'],
                'state' => $state,
                'allow_signup' => 'true',
            ],
            'google' => [
                'client_id' => $credentials['client_id'],
                'redirect_uri' => $credentials['redirect_uri'],
                'response_type' => 'code',
                'scope' => $credentials['scopes'],
                'state' => $state,
                'access_type' => 'online',
                'prompt' => 'select_account',
            ],
            default => [
                'client_id' => $credentials['client_id'],
                'response_type' => 'code',
                'state' => $state,
            ],
        };

        $base = match ($provider) {
            'github' => 'https://github.com/login/oauth/authorize',
            'google' => 'https://accounts.google.com/o/oauth2/v2/auth',
            default => 'https://bitbucket.org/site/oauth2/authorize',
        };

        return redirect()->away($base.'?'.http_build_query($query));
    }

    public function callback(Request $request, string $provider): RedirectResponse
    {
        if (! in_array($provider, SpaceSocialAuth::PROVIDERS, true) || $provider === 'github') {
            return $this->socialError($provider, 'That sign-in provider is not supported.', '/login');
        }

        $state = (string) $request->query('state', '');
        $code = (string) $request->query('code', '');
        $pending = $state !== '' ? Cache::pull('space:social:state:'.$state) : null;
        $returnTo = is_array($pending) ? (string) ($pending['return_to'] ?? '/login') : '/login';

        if (
            ! is_array($pending)
            || ($pending['provider'] ?? null) !== $provider
            || $code === ''
            || ! SpaceSocialAuth::enabled($provider)
        ) {
            return $this->socialError($provider, 'That sign-in link expired. Try again.', $returnTo);
        }

        try {
            $token = $this->exchangeCode($provider, $code);
            $profile = $this->profile($provider, $token);
            $user = $this->resolveUser($provider, $profile);

            return $this->redirectWithCode($provider, $user);
        } catch (RuntimeException $exception) {
            return $this->socialError($provider, $exception->getMessage(), $returnTo);
        }
    }

    /**
     * The existing GitHub OAuth callback hands a login here after it reads the
     * GitHub profile. A connection flow never reaches this method.
     *
     * @param  array<string, mixed>  $profile
     */
    public function completeGithubLogin(string $token, array $profile): RedirectResponse
    {
        try {
            $email = $this->githubEmail($token);
            if (blank($email)) {
                throw new RuntimeException('GitHub did not share a verified email address. Use email and password instead.');
            }
            $profile['email'] = $email;
            $user = $this->resolveUser('github', $profile);
            $user->forceFill([
                'space_github_token' => $token,
                'space_github_username' => $profile['login'] ?? null,
            ])->save();

            return $this->redirectWithCode('github', $user);
        } catch (RuntimeException $exception) {
            return $this->socialError('github', $exception->getMessage(), '/login');
        }
    }

    public function exchange(Request $request): JsonResponse
    {
        $data = $request->validate([
            'code' => ['required', 'string', 'max:128'],
        ]);

        $pending = Cache::pull('space:social:exchange:'.$data['code']);
        if (! is_array($pending)) {
            return response()->json(['message' => 'That sign-in code expired. Try again.'], 422);
        }

        $user = User::query()->find($pending['user_id'] ?? null);
        if (! $user) {
            return response()->json(['message' => 'The Space account no longer exists.'], 422);
        }

        if (filled($user->space_suspended_at)) {
            return response()->json(['message' => 'This account is suspended. Contact support to restore it.'], 403);
        }

        return response()->json(app(AuthController::class)->socialSession($user));
    }

    /**
     * @param  array<string, mixed>  $profile
     */
    private function resolveUser(string $provider, array $profile): User
    {
        $email = Str::lower(trim((string) ($profile['email'] ?? '')));
        if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
            throw new RuntimeException('That provider did not share a verified email address. Use email and password instead.');
        }

        $user = User::query()->where('email', $email)->first();
        if ($user) {
            if (filled($user->space_suspended_at)) {
                throw new RuntimeException('This account is suspended. Contact support to restore it.');
            }
            if (filled($user->two_factor_confirmed_at)) {
                throw new RuntimeException('Two-factor authentication is enabled for this account. Sign in with your password instead.');
            }

            return $user;
        }

        if (! User::query()->exists()) {
            throw new RuntimeException('Create the first Space account with email and password.');
        }

        $name = trim((string) ($profile['name'] ?? ''));
        if ($name === '') {
            $name = Str::headline(Str::before($email, '@'));
        }

        $user = User::query()->create([
            'name' => $name,
            'email' => $email,
            'password' => Hash::make(Str::random(64)),
        ]);

        $user->forceFill([
            'space_plan' => 'free',
            'email_verified_at' => now(),
        ])->save();

        SpaceProfile::touch($user);

        return $user;
    }

    private function redirectWithCode(string $provider, User $user): RedirectResponse
    {
        $code = Str::random(64);
        Cache::put('space:social:exchange:'.$code, ['user_id' => $user->id], now()->addMinutes(2));

        return redirect()->away(rtrim((string) config('space.url'), '/').'/auth/callback?'.http_build_query([
            'code' => $code,
            'provider' => $provider,
        ]));
    }

    private function exchangeCode(string $provider, string $code): string
    {
        $credentials = SpaceSocialAuth::credentials($provider);

        $response = match ($provider) {
            'google' => Http::asForm()->acceptJson()->timeout(15)->post('https://oauth2.googleapis.com/token', [
                'client_id' => $credentials['client_id'],
                'client_secret' => $credentials['client_secret'],
                'code' => $code,
                'grant_type' => 'authorization_code',
                'redirect_uri' => $credentials['redirect_uri'],
            ]),
            default => Http::withBasicAuth((string) $credentials['client_id'], (string) $credentials['client_secret'])
                ->asForm()
                ->acceptJson()
                ->timeout(15)
                ->post('https://bitbucket.org/site/oauth2/access_token', [
                    'grant_type' => 'authorization_code',
                    'code' => $code,
                ]),
        };

        $token = $response->json('access_token');
        if ($response->failed() || ! is_string($token) || $token === '') {
            throw new RuntimeException('The sign-in provider rejected the request. Try again.');
        }

        return $token;
    }

    /**
     * @return array{email: string|null, name: string|null, avatar: string|null, id: string|null}
     */
    private function profile(string $provider, string $token): array
    {
        $response = $this->providerClient($provider, $token)->get(match ($provider) {
            'google' => 'https://www.googleapis.com/oauth2/v3/userinfo',
            default => 'https://api.bitbucket.org/2.0/user',
        });

        if ($response->failed()) {
            throw new RuntimeException('The sign-in provider could not read your profile. Try again.');
        }

        if ($provider === 'google') {
            if ($response->json('email_verified') !== true) {
                throw new RuntimeException('Google did not share a verified email address. Use email and password instead.');
            }

            return [
                'email' => $response->json('email'),
                'name' => $response->json('name'),
                'avatar' => $response->json('picture'),
                'id' => $response->json('sub'),
            ];
        }

        $email = $this->bitbucketEmail($token);

        return [
            'email' => $email,
            'name' => $response->json('display_name') ?: $response->json('username'),
            'avatar' => data_get($response->json(), 'links.avatar.href'),
            'id' => $response->json('uuid'),
        ];
    }

    private function bitbucketEmail(string $token): ?string
    {
        $response = $this->providerClient('bitbucket', $token)->get('https://api.bitbucket.org/2.0/user/emails');
        if ($response->failed()) {
            return null;
        }

        $emails = collect($response->json('values') ?? []);
        $primary = $emails->first(fn ($email) => is_array($email) && ($email['is_primary'] ?? false) && ($email['is_confirmed'] ?? false));

        return is_array($primary) ? ($primary['email'] ?? null) : null;
    }

    private function githubEmail(string $token): ?string
    {
        $response = Http::withToken($token)
            ->withUserAgent('Space-Hosting')
            ->withHeaders(['Accept' => 'application/vnd.github+json', 'X-GitHub-Api-Version' => '2022-11-28'])
            ->timeout(15)
            ->get('https://api.github.com/user/emails');

        if ($response->failed()) {
            return null;
        }

        $emails = collect($response->json() ?? []);
        $primary = $emails->first(fn ($email) => is_array($email) && ($email['primary'] ?? false) && ($email['verified'] ?? false));

        return is_array($primary) ? ($primary['email'] ?? null) : null;
    }

    private function providerClient(string $provider, string $token): PendingRequest
    {
        return Http::withToken($token)
            ->withUserAgent('Space-Hosting')
            ->timeout(15)
            ->acceptJson();
    }

    public function socialError(string $provider, string $message, string $returnTo = '/login'): RedirectResponse
    {
        $path = $returnTo === '/register' ? '/register' : '/login';

        return redirect()->away(rtrim((string) config('space.url'), '/').$path.'?'.http_build_query([
            'social_error' => $message,
            'provider' => $provider,
        ]));
    }

    private function notConfiguredMessage(string $provider): string
    {
        return match ($provider) {
            'google' => 'Google sign-in is not configured yet. Add GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET.',
            'bitbucket' => 'Bitbucket sign-in is not configured yet. Add BITBUCKET_CLIENT_ID and BITBUCKET_CLIENT_SECRET.',
            default => 'GitHub sign-in is not configured yet. Add SPACE_GITHUB_CLIENT_ID and SPACE_GITHUB_CLIENT_SECRET.',
        };
    }
}
