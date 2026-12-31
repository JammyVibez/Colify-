<?php

use App\Jobs\DeleteProjectJob;
use App\Jobs\DockerCleanupJob;
use App\Models\Application;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

function platformOwner(): User
{
    return User::query()->findOrFail(0);
}

function registerSpaceUser(string $email = 'customer@example.com'): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'Space Customer',
        'email' => $email,
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    return [$response, User::query()->where('email', $email)->firstOrFail()];
}

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);

    InstanceSettings::query()->forceCreate([
        'id' => 0,
        'is_registration_enabled' => false,
        'is_api_enabled' => true,
    ]);

    $rootTeam = Team::query()->forceCreate([
        'id' => 0,
        'name' => 'Platform Team',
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

it('offers self-serve signup even when the instance registration setting is off', function () {
    $this->getJson('/api/v1/auth/config')
        ->assertOk()
        ->assertJson(['registration_enabled' => true, 'has_users' => true]);

    [$response, $user] = registerSpaceUser();

    $teamId = $response->json('team.id');
    $response->assertCreated()
        ->assertJsonPath('user.plan', 'free')
        ->assertJsonPath('user.is_admin', false);

    expect($teamId)->not->toBe(0);
    expect($user->space_plan)->toBe('free');
    expect($user->teams()->whereKey(0)->exists())->toBeFalse();
    expect($user->teams()->whereKey($teamId)->first()?->pivot?->role)->toBe('owner');
});

it('lets a new account create a project on the platform team at once', function () {
    [$response] = registerSpaceUser();

    $this->withToken($response->json('token'))
        ->postJson('/api/v1/projects', ['name' => 'First Project'])
        ->assertCreated();
});

it('shows each account only its own projects and applications on the platform team', function () {
    [$responseA] = registerSpaceUser('first@example.com');
    [$responseB, $userB] = registerSpaceUser('second@example.com');

    $this->withToken($responseA->json('token'))
        ->postJson('/api/v1/projects', ['name' => 'First Project'])
        ->assertCreated();

    $teamB = $userB->teams()->where('teams.id', '!=', 0)->firstOrFail();
    $projectB = Project::query()->create([
        'name' => 'Second Project',
        'team_id' => $teamB->id,
        'space_owner_id' => $userB->id,
    ]);
    Application::factory()->create([
        'environment_id' => $projectB->environments()->firstOrFail()->id,
        'space_owner_id' => $userB->id,
    ]);

    $this->app['auth']->forgetGuards();

    $this->withToken($responseA->json('token'))->getJson('/api/v1/projects')->assertOk()->assertJsonCount(1);
    $this->withToken($responseA->json('token'))->getJson('/api/v1/applications')->assertOk()->assertJsonCount(0);

    $this->app['auth']->forgetGuards();

    $this->withToken($responseB->json('token'))->getJson('/api/v1/projects')->assertOk()->assertJsonCount(1);
    $this->withToken($responseB->json('token'))->getJson('/api/v1/applications')->assertOk()->assertJsonCount(1);
});

it('limits a free account to two projects', function () {
    [$response, $user] = registerSpaceUser();
    $token = $response->json('token');

    foreach (['One', 'Two'] as $name) {
        $this->withToken($token)->postJson('/api/v1/projects', ['name' => $name])->assertCreated();
    }

    $this->withToken($token)
        ->postJson('/api/v1/projects', ['name' => 'Three'])
        ->assertForbidden()
        ->assertJsonPath('code', 'plan_limit_reached')
        ->assertJsonPath('limit', 2);

    expect(Project::query()->where('space_owner_id', $user->id)->count())->toBe(2);
});

it('limits a free account to two applications', function () {
    [$response, $user] = registerSpaceUser();
    $token = $response->json('token');

    Application::factory()->count(2)->create(['space_owner_id' => $user->id]);

    $this->withToken($token)
        ->postJson('/api/v1/applications/public', [
            'project_uuid' => 'missing',
            'server_uuid' => 'missing',
            'git_repository' => 'https://github.com/example/app',
            'git_branch' => 'main',
            'build_pack' => 'railpack',
        ])
        ->assertForbidden()
        ->assertJsonPath('code', 'plan_limit_reached')
        ->assertJsonPath('resource', 'applications');
});

it('shows the plan of the signed-in account', function () {
    [$response] = registerSpaceUser();
    $token = $response->json('token');

    $this->withToken($token)
        ->getJson('/api/v1/plan')
        ->assertOk()
        ->assertJsonPath('plan', 'free')
        ->assertJsonPath('is_admin', false)
        ->assertJsonPath('limits.applications', 2)
        ->assertJsonPath('usage.applications', 0);
});

it('blocks a customer from changing their own plan', function () {
    [$response, $user] = registerSpaceUser();
    $token = $response->json('token');

    $this->withToken($token)
        ->postJson('/api/v1/plan', ['plan' => 'pro'])
        ->assertForbidden();

    expect($user->fresh()->space_plan)->toBe('free');
});

it('keeps the admin overview private to the platform owner', function () {
    [$response, $user] = registerSpaceUser();
    $customerToken = $response->json('token');

    $this->withToken($customerToken)->getJson('/api/v1/admin/overview')->assertForbidden();

    $ownerToken = platformOwner()->createToken('space', ['read', 'write', 'deploy', 'delete'], null, 0)->plainTextToken;

    $this->app['auth']->forgetGuards();

    $this->withToken($ownerToken)
        ->getJson('/api/v1/admin/overview')
        ->assertOk()
        ->assertJsonPath('totals.users', 2)
        ->assertJsonStructure(['totals', 'users', 'applications', 'deployments']);

    $this->withToken($ownerToken)
        ->patchJson("/api/v1/admin/users/{$user->id}", ['plan' => 'pro', 'suspended' => true])
        ->assertOk()
        ->assertJsonPath('plan', 'pro')
        ->assertJsonPath('suspended', true);
});

it('lets the platform owner delete any project with its server resources', function () {
    Queue::fake();

    [$response, $customer] = registerSpaceUser('purge-customer@example.com');
    $team = $customer->teams()->where('teams.id', '!=', 0)->firstOrFail();
    $project = Project::query()->create([
        'name' => 'Customer Project',
        'team_id' => $team->id,
        'space_owner_id' => $customer->id,
    ]);

    $ownerToken = platformOwner()->createToken('space', ['read', 'write', 'deploy', 'delete'], null, 0)->plainTextToken;
    $this->app['auth']->forgetGuards();

    $this->withToken($ownerToken)
        ->deleteJson("/api/v1/admin/projects/{$project->uuid}", ['delete_backups' => true])
        ->assertStatus(202);

    Queue::assertPushed(DeleteProjectJob::class, fn (DeleteProjectJob $job): bool => $job->projectId === $project->id && $job->deleteBackups);
});

it('keeps maintenance and cache cleanup private to the platform owner', function () {
    [$response] = registerSpaceUser('maintenance-customer@example.com');

    $this->withToken($response->json('token'))
        ->getJson('/api/v1/admin/maintenance')
        ->assertForbidden();

    $this->withToken($response->json('token'))
        ->postJson('/api/v1/admin/maintenance/cache')
        ->assertForbidden();
});

it('reports storage and queues Docker cleanup for the platform owner', function () {
    Queue::fake();
    Process::fake();

    $platform = Server::factory()->make(['team_id' => 0, 'name' => 'Space Cloud']);
    $platform->forceFill(['id' => 0])->save();

    $ownerToken = platformOwner()->createToken('space', ['read', 'write', 'deploy', 'delete'], null, 0)->plainTextToken;
    $this->app['auth']->forgetGuards();

    $this->withToken($ownerToken)
        ->getJson('/api/v1/admin/maintenance')
        ->assertOk()
        ->assertJsonStructure([
            'server' => ['uuid', 'name', 'disk_usage'],
            'storage' => ['cache_bytes', 'view_bytes', 'log_bytes'],
        ]);

    $this->withToken($ownerToken)
        ->postJson('/api/v1/admin/maintenance/docker', [
            'delete_unused_networks' => true,
            'delete_unused_volumes' => false,
        ])
        ->assertStatus(202);

    Queue::assertPushed(DockerCleanupJob::class);
});

it('blocks sign in and API calls for a suspended account', function () {
    [$response, $user] = registerSpaceUser();
    $token = $response->json('token');

    $user->forceFill(['space_suspended_at' => now()])->save();

    $this->postJson('/api/v1/auth/login', [
        'email' => 'customer@example.com',
        'password' => 'Password1!@',
    ])->assertForbidden();

    $this->withToken($token)->getJson('/api/v1/team')->assertForbidden();
});
