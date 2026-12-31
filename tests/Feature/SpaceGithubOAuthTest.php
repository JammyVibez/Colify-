<?php

use App\Models\InstanceSettings;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function oauthSpaceUser(): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'OAuth Customer',
        'email' => 'oauth@example.com',
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    return [$response, User::query()->where('email', 'oauth@example.com')->firstOrFail()];
}

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);
    config()->set('app.url', 'https://api.space.test');
    config()->set('space.url', 'https://space.test');
    config()->set('space.github.client_id', 'client-id');
    config()->set('space.github.client_secret', 'client-secret');

    InstanceSettings::query()->forceCreate([
        'id' => 0,
        'is_registration_enabled' => false,
        'is_api_enabled' => true,
    ]);

    Team::query()->forceCreate([
        'id' => 0,
        'name' => 'Root Team',
        'personal_team' => true,
        'show_boarding' => false,
    ]);

    $owner = (new User)->forceFill([
        'id' => 0,
        'name' => 'Platform Owner',
        'email' => 'owner@example.com',
        'password' => bcrypt('Password1!@'),
    ]);
    $owner->save();
});

it('connects GitHub through OAuth and redirects back to Space', function () {
    Http::fake([
        'github.com/login/oauth/access_token' => Http::response([
            'access_token' => 'oauth-access-token',
            'token_type' => 'bearer',
            'scope' => 'repo,read:user',
        ], 200),
        'api.github.com/user' => Http::response(['login' => 'octocat'], 200),
    ]);

    [$response, $user] = oauthSpaceUser();
    $token = $response->json('token');

    $start = $this->withToken($token)
        ->postJson('/api/v1/space/github/oauth/url', ['return_to' => '/deploy'])
        ->assertOk()
        ->assertJsonStructure(['url', 'state']);

    expect($start->json('url'))
        ->toStartWith('https://github.com/login/oauth/authorize?')
        ->toContain('client_id=client-id')
        ->toContain('scope=read%3Auser+repo')
        ->toContain('redirect_uri='.urlencode('https://api.space.test/api/v1/space/github/oauth/callback'));

    $this->get('/api/v1/space/github/oauth/callback?code=code-123&state='.urlencode($start->json('state')))
        ->assertRedirect('https://space.test/github/connected?github=connected&return_to=%2Fdeploy');

    $user->refresh();
    expect($user->space_github_token)->toBe('oauth-access-token');
    expect($user->space_github_username)->toBe('octocat');
});

it('rejects an expired OAuth state and redirects with an error', function () {
    [$response] = oauthSpaceUser();

    $this->get('/api/v1/space/github/oauth/callback?code=code-123&state=missing-state')
        ->assertRedirect('https://space.test/github/connected?github=error&return_to=%2Fsettings&reason=The+GitHub+connection+expired.+Try+again.');
});

it('does not start OAuth when the app is not configured', function () {
    config()->set('space.github.client_id', null);
    config()->set('space.github.client_secret', null);

    [$response] = oauthSpaceUser();

    $this->withToken($response->json('token'))
        ->postJson('/api/v1/space/github/oauth/url')
        ->assertStatus(503)
        ->assertJsonPath('code', 'github_oauth_not_configured');
});

it('does not allow an absolute return URL', function () {
    Http::fake([
        'github.com/login/oauth/access_token' => Http::response(['access_token' => 'oauth-access-token'], 200),
        'api.github.com/user' => Http::response(['login' => 'octocat'], 200),
    ]);

    [$response] = oauthSpaceUser();

    $start = $this->withToken($response->json('token'))
        ->postJson('/api/v1/space/github/oauth/url', ['return_to' => '//evil.example/phish'])
        ->assertOk();

    $this->get('/api/v1/space/github/oauth/callback?code=code-123&state='.urlencode($start->json('state')))
        ->assertRedirect('https://space.test/github/connected?github=connected&return_to=%2Fsettings');
});
