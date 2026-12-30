<?php

use App\Models\InstanceSettings;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function githubSpaceUser(): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'GitHub Customer',
        'email' => 'github@example.com',
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    return [$response, User::query()->where('email', 'github@example.com')->firstOrFail()];
}

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);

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

it('connects a GitHub token and hides the token in the user payload', function () {
    Http::fake([
        'api.github.com/user' => Http::response(['login' => 'octocat'], 200),
    ]);

    [$response, $user] = githubSpaceUser();
    $token = $response->json('token');

    $this->withToken($token)
        ->getJson('/api/v1/space/github')
        ->assertOk()
        ->assertJson(['connected' => false, 'username' => null]);

    $this->withToken($token)
        ->postJson('/api/v1/space/github/token', ['token' => str_repeat('a', 30)])
        ->assertOk()
        ->assertJson(['connected' => true, 'username' => 'octocat']);

    $user->refresh();
    expect($user->space_github_username)->toBe('octocat');
    expect($user->space_github_token)->toBe(str_repeat('a', 30));
    expect($user->toArray())->not->toHaveKey('space_github_token');
});

it('rejects a GitHub token that GitHub does not accept', function () {
    Http::fake([
        'api.github.com/user' => Http::response(['message' => 'Bad credentials'], 401),
    ]);

    [$response, $user] = githubSpaceUser();

    $this->withToken($response->json('token'))
        ->postJson('/api/v1/space/github/token', ['token' => str_repeat('a', 30)])
        ->assertUnprocessable();

    expect($user->fresh()->space_github_token)->toBeNull();
});

it('lists GitHub repositories and reads branches and the build pack', function () {
    Http::fake([
        'api.github.com/user' => Http::response(['login' => 'octocat'], 200),
        'api.github.com/user/repos*' => Http::response([
            [
                'full_name' => 'octocat/hello-world',
                'name' => 'hello-world',
                'owner' => ['login' => 'octocat'],
                'private' => false,
                'default_branch' => 'main',
                'html_url' => 'https://github.com/octocat/hello-world',
            ],
            [
                'full_name' => 'octocat/secret',
                'name' => 'secret',
                'owner' => ['login' => 'octocat'],
                'private' => true,
                'default_branch' => 'main',
            ],
        ], 200),
        'api.github.com/repos/octocat/hello-world' => Http::response([
            'full_name' => 'octocat/hello-world',
            'name' => 'hello-world',
            'private' => false,
            'default_branch' => 'main',
        ], 200),
        'api.github.com/repos/octocat/hello-world/branches*' => Http::response([
            ['name' => 'main'],
            ['name' => 'develop'],
        ], 200),
        'api.github.com/repos/octocat/hello-world/contents*' => Http::response([
            ['name' => 'Dockerfile'],
            ['name' => 'package.json'],
        ], 200),
    ]);

    [$response] = githubSpaceUser();
    $token = $response->json('token');

    $this->withToken($token)
        ->postJson('/api/v1/space/github/token', ['token' => str_repeat('a', 30)])
        ->assertOk();

    $this->withToken($token)
        ->getJson('/api/v1/space/github/repositories')
        ->assertOk()
        ->assertJsonPath('repositories.0.full_name', 'octocat/hello-world')
        ->assertJsonPath('repositories.0.deployable', true)
        ->assertJsonPath('repositories.1.deployable', true)
        ->assertJsonPath('repositories.1.private', true);

    $this->withToken($token)
        ->getJson('/api/v1/space/github/repositories/octocat/hello-world')
        ->assertOk()
        ->assertJsonPath('default_branch', 'main')
        ->assertJsonPath('build_pack', 'dockerfile')
        ->assertJsonPath('branches', ['main', 'develop'])
        ->assertJsonPath('git_repository', 'https://github.com/octocat/hello-world');
});

it('disconnects GitHub and clears the token', function () {
    Http::fake([
        'api.github.com/user' => Http::response(['login' => 'octocat'], 200),
    ]);

    [$response, $user] = githubSpaceUser();
    $token = $response->json('token');

    $this->withToken($token)
        ->postJson('/api/v1/space/github/token', ['token' => str_repeat('a', 30)])
        ->assertOk();

    $this->withToken($token)
        ->deleteJson('/api/v1/space/github')
        ->assertOk()
        ->assertJson(['connected' => false]);

    expect($user->fresh()->space_github_token)->toBeNull();
});
