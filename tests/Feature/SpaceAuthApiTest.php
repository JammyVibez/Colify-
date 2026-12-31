<?php

use App\Models\InstanceSettings;
use App\Models\Team;
use App\Models\User;
use App\Support\RootSetupWindow;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);

    InstanceSettings::query()->forceCreate([
        'id' => 0,
        'is_registration_enabled' => true,
        'is_api_enabled' => false,
    ]);

    Team::query()->forceCreate([
        'id' => 0,
        'name' => 'Root Team',
        'personal_team' => true,
    ]);
});

function spaceMember(): User
{
    $team = Team::factory()->create();
    $user = User::factory()->create([
        'email' => 'member@example.com',
        'password' => bcrypt('Password1!@'),
    ]);
    $team->members()->attach($user->id, ['role' => 'owner']);

    return $user;
}

it('reports the public auth settings and social providers', function () {
    $this->getJson('/api/v1/auth/config')
        ->assertOk()
        ->assertJson([
            'has_users' => false,
            'registration_enabled' => true,
        ])
        ->assertJsonPath('social.google.enabled', false)
        ->assertJsonPath('social.github.enabled', false)
        ->assertJsonPath('social.bitbucket.enabled', false);
});

it('reports the public backend URL for a configured social provider', function () {
    config()->set('app.url', 'https://api.space.test');
    config()->set('space.github.client_id', 'github-client');
    config()->set('space.github.client_secret', 'github-secret');

    $this->getJson('/api/v1/auth/config')
        ->assertOk()
        ->assertJsonPath('social.github.enabled', true)
        ->assertJsonPath('social.github.start_url', 'https://api.space.test/api/v1/space/auth/oauth/github/redirect');
});

it('requests repository access when starting a GitHub sign-in', function () {
    config()->set('space.github.client_id', 'github-client');
    config()->set('space.github.client_secret', 'github-secret');

    $this->get('/api/v1/space/auth/oauth/github/redirect?from=register')
        ->assertRedirectContains('https://github.com/login/oauth/authorize')
        ->assertRedirectContains('scope=read%3Auser+user%3Aemail+repo');
});

it('starts a configured Google sign-in', function () {
    config()->set('space.social.google.client_id', 'google-client');
    config()->set('space.social.google.client_secret', 'google-secret');

    $this->get('/api/v1/space/auth/oauth/google/redirect?from=register')
        ->assertRedirectContains('https://accounts.google.com/o/oauth2/v2/auth')
        ->assertRedirectContains('client_id=google-client');
});

it('sends an unconfigured social sign-in back to the sign-in page', function () {
    $this->get('/api/v1/space/auth/oauth/bitbucket/redirect?from=register')
        ->assertRedirectContains('/register?social_error=')
        ->assertRedirectContains('provider=bitbucket');
});

it('exchanges a one-time social code for a Space session', function () {
    $user = spaceMember();
    $user->forceFill(['space_plan' => 'free'])->save();
    Cache::put('space:social:exchange:one-time-code', ['user_id' => $user->id], now()->addMinutes(2));

    $response = $this->postJson('/api/v1/space/auth/social/exchange', ['code' => 'one-time-code']);

    $response->assertOk()->assertJsonStructure(['token', 'user' => ['id', 'email', 'is_admin'], 'team']);
    expect($response->json('user.email'))->toBe('member@example.com');

    $this->postJson('/api/v1/space/auth/social/exchange', ['code' => 'one-time-code'])
        ->assertUnprocessable();
});

it('rejects a social callback when the state belongs to another provider', function () {
    config()->set('space.social.google.client_id', 'google-client');
    config()->set('space.social.google.client_secret', 'google-secret');
    Cache::put('space:social:state:cross-provider', ['provider' => 'bitbucket', 'return_to' => '/login'], now()->addMinutes(5));
    Http::fake();

    $this->get('/api/v1/space/auth/oauth/google/callback?state=cross-provider&code=abc')
        ->assertRedirectContains('/login?social_error=')
        ->assertRedirectContains('provider=google');

    Http::assertNothingSent();
});

it('does not sign in a Google account without a verified email', function () {
    config()->set('space.social.google.client_id', 'google-client');
    config()->set('space.social.google.client_secret', 'google-secret');

    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'google-token']),
        'https://www.googleapis.com/oauth2/v3/userinfo' => Http::response([
            'email' => 'person@example.com',
            'email_verified' => false,
            'sub' => 'google-user',
        ]),
    ]);

    Cache::put('space:social:state:google-state', ['provider' => 'google', 'return_to' => '/login'], now()->addMinutes(5));

    $this->get('/api/v1/space/auth/oauth/google/callback?state=google-state&code=abc')
        ->assertRedirectContains('/login?social_error=')
        ->assertRedirectContains('verified');

    expect(User::query()->where('email', 'person@example.com')->exists())->toBeFalse();
});

it('creates a Space account from a verified Google sign-in', function () {
    config()->set('space.social.google.client_id', 'google-client');
    config()->set('space.social.google.client_secret', 'google-secret');

    Http::fake([
        'https://oauth2.googleapis.com/token' => Http::response(['access_token' => 'google-token']),
        'https://www.googleapis.com/oauth2/v3/userinfo' => Http::response([
            'email' => 'person@example.com',
            'email_verified' => true,
            'name' => 'Google Person',
            'sub' => 'google-user',
        ]),
    ]);

    Cache::put('space:social:state:google-state', ['provider' => 'google', 'return_to' => '/login'], now()->addMinutes(5));
    User::factory()->create(['email' => 'existing@example.com']);

    $response = $this->get('/api/v1/space/auth/oauth/google/callback?state=google-state&code=abc');
    $response->assertRedirectContains('/auth/callback?');

    parse_str(parse_url((string) $response->headers->get('Location'), PHP_URL_QUERY), $query);
    $exchange = $this->postJson('/api/v1/space/auth/social/exchange', ['code' => $query['code'] ?? '']);

    $exchange->assertOk()->assertJsonPath('user.email', 'person@example.com');
    expect(User::query()->where('email', 'person@example.com')->first()->teams)->not->toBeEmpty();
});

it('rejects a GitHub login callback without a stored state', function () {
    config()->set('space.github.client_id', 'github-client');
    config()->set('space.github.client_secret', 'github-secret');
    Http::fake();

    $this->get('/api/v1/space/github/oauth/callback?state=login-forged&code=abc')
        ->assertRedirectContains('/login?social_error=')
        ->assertRedirectContains('provider=github');

    Http::assertNothingSent();
});

it('creates a Space account from a verified GitHub sign-in', function () {
    config()->set('space.github.client_id', 'github-client');
    config()->set('space.github.client_secret', 'github-secret');
    Cache::put('space:social:login:github:login-state', ['provider' => 'github', 'return_to' => '/login'], now()->addMinutes(5));
    User::factory()->create(['email' => 'existing@example.com']);

    Http::fake([
        'https://github.com/login/oauth/access_token' => Http::response(['access_token' => 'github-token']),
        'https://api.github.com/user' => Http::response(['login' => 'octocat', 'email' => 'octo@example.com', 'name' => 'Octo Cat']),
        'https://api.github.com/user/emails' => Http::response([
            ['email' => 'octo@example.com', 'primary' => true, 'verified' => true],
        ]),
    ]);

    $response = $this->get('/api/v1/space/github/oauth/callback?state=login-state&code=abc');
    $response->assertRedirectContains('/auth/callback?');

    parse_str(parse_url((string) $response->headers->get('Location'), PHP_URL_QUERY), $query);
    $exchange = $this->postJson('/api/v1/space/auth/social/exchange', ['code' => $query['code'] ?? '']);

    $exchange->assertOk()->assertJsonPath('user.email', 'octo@example.com');

    $user = User::query()->where('email', 'octo@example.com')->firstOrFail();
    expect($user->space_github_token)->toBe('github-token');
    expect($user->space_github_username)->toBe('octocat');
});

it('registers the first Space user as root and turns on API access', function () {
    RootSetupWindow::openIfNoUserExists();

    $response = $this->postJson('/api/v1/auth/register', [
        'name' => 'Root User',
        'email' => 'root@example.com',
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    $response->assertCreated()
        ->assertJsonStructure([
            'token',
            'user' => ['id', 'name', 'email', 'is_root'],
            'team' => ['id', 'name', 'uuid'],
        ]);
    expect($response->json('user.is_root'))->toBeTrue();
    expect(instanceSettings()->fresh()->is_api_enabled)->toBeTrue();

    $this->withToken($response->json('token'))
        ->getJson('/api/v1/team')
        ->assertOk()
        ->assertJsonPath('name', 'Root Team');
});

it('blocks the first registration when the setup window is closed', function () {
    $this->postJson('/api/v1/auth/register', [
        'name' => 'Root User',
        'email' => 'root@example.com',
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ])->assertUnprocessable();

    expect(User::count())->toBe(0);
});

it('logs in with email and password and turns on API access', function () {
    spaceMember();

    $response = $this->postJson('/api/v1/auth/login', [
        'email' => 'member@example.com',
        'password' => 'Password1!@',
    ]);

    $response->assertOk()->assertJsonStructure(['token', 'user', 'team']);
    expect(instanceSettings()->fresh()->is_api_enabled)->toBeTrue();

    $this->withToken($response->json('token'))
        ->getJson('/api/v1/team')
        ->assertOk();
});

it('rejects a wrong password without a token', function () {
    spaceMember();

    $this->postJson('/api/v1/auth/login', [
        'email' => 'member@example.com',
        'password' => 'wrong-password',
    ])->assertUnprocessable()->assertJsonValidationErrors('email');

    expect(instanceSettings()->fresh()->is_api_enabled)->toBeFalse();
});

it('requires a token for protected endpoints', function () {
    $this->getJson('/api/v1/applications')->assertUnauthorized();
});

it('revokes the token on logout', function () {
    $user = spaceMember();
    $team = $user->teams()->first();
    $token = $user->createToken('space', ['read'], null, $team->id)->plainTextToken;

    $this->withToken($token)->postJson('/api/v1/auth/logout')->assertOk();
    expect($user->tokens()->count())->toBe(0);

    $this->app['auth']->forgetGuards();
    $this->withToken($token)->getJson('/api/v1/team')->assertUnauthorized();
});
