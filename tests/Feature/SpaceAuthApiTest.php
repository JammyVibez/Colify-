<?php

use App\Models\InstanceSettings;
use App\Models\Team;
use App\Models\User;
use App\Support\RootSetupWindow;
use Illuminate\Foundation\Testing\RefreshDatabase;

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

it('reports the public auth settings', function () {
    $this->getJson('/api/v1/auth/config')
        ->assertOk()
        ->assertJson([
            'has_users' => false,
            'registration_enabled' => true,
        ]);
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
