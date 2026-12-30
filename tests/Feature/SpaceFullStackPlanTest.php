<?php

use App\Models\Environment;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);
    InstanceSettings::query()->forceCreate([
        'id' => 0,
        'is_registration_enabled' => false,
        'is_api_enabled' => true,
    ]);

    $this->team = Team::factory()->create();
    $this->user = User::factory()->create(['space_plan' => 'free']);
    $this->team->members()->attach($this->user->id, ['role' => 'owner']);
    session(['currentTeam' => $this->team]);

    $this->token = $this->user->createToken('full-stack-plan-test', ['*'])->plainTextToken;
    $this->server = Server::factory()->create(['team_id' => $this->team->id]);
    $this->project = Project::factory()->create(['team_id' => $this->team->id]);
    $this->environment = Environment::factory()->create(['project_id' => $this->project->id]);

    Queue::fake();
});

function publicDockerfilePayload(): array
{
    return [
        'project_uuid' => test()->project->uuid,
        'environment_uuid' => test()->environment->uuid,
        'server_uuid' => test()->server->uuid,
        'git_repository' => 'https://gitlab.com/space-tests/dockerfile-app',
        'git_branch' => 'main',
        'build_pack' => 'dockerfile',
        'name' => 'dockerfile-app',
    ];
}

function dockerImagePayload(): array
{
    return [
        'project_uuid' => test()->project->uuid,
        'environment_uuid' => test()->environment->uuid,
        'server_uuid' => test()->server->uuid,
        'docker_registry_image_name' => 'nginx',
        'docker_registry_image_tag' => 'latest',
        'ports_exposes' => '80',
        'name' => 'image-app',
    ];
}

it('blocks Dockerfile deploys on the free plan', function () {
    $this->withToken($this->token)
        ->postJson('/api/v1/applications/public', publicDockerfilePayload())
        ->assertForbidden()
        ->assertJsonPath('code', 'pro_feature')
        ->assertJsonPath('feature', 'full_stack')
        ->assertJsonPath('plan', 'free');
});

it('blocks Docker image deploys on the free plan', function () {
    $this->withToken($this->token)
        ->postJson('/api/v1/applications/dockerimage', dockerImagePayload())
        ->assertForbidden()
        ->assertJsonPath('code', 'pro_feature');
});

it('allows Docker image deploys on the Pro plan', function () {
    $this->user->forceFill(['space_plan' => 'pro'])->save();

    $this->withToken($this->token)
        ->postJson('/api/v1/applications/dockerimage', dockerImagePayload())
        ->assertCreated()
        ->assertJsonStructure(['uuid']);
});

it('keeps ordinary framework deploys available on the free plan', function () {
    $payload = publicDockerfilePayload();
    $payload['build_pack'] = 'railpack';
    $payload['name'] = 'framework-app';

    $this->withToken($this->token)
        ->postJson('/api/v1/applications/public', $payload)
        ->assertCreated();
});

it('blocks Android builds on the free plan', function () {
    $payload = publicDockerfilePayload();
    $payload['build_pack'] = 'android';
    $payload['name'] = 'android-app';

    $this->withToken($this->token)
        ->postJson('/api/v1/applications/public', $payload)
        ->assertForbidden()
        ->assertJsonPath('code', 'pro_feature')
        ->assertJsonPath('feature', 'android')
        ->assertJsonPath('plan', 'free')
        ->assertJsonPath('message', 'Android APK builds are part of the Pro plan and above.');
});

it('allows Android builds on the Pro plan', function () {
    $this->user->forceFill(['space_plan' => 'pro'])->save();

    $payload = publicDockerfilePayload();
    $payload['build_pack'] = 'android';
    $payload['name'] = 'android-app';

    $this->withToken($this->token)
        ->postJson('/api/v1/applications/public', $payload)
        ->assertCreated()
        ->assertJsonStructure(['uuid']);
});

it('allows Android builds on the Enterprise plan', function () {
    $this->user->forceFill(['space_plan' => 'enterprise'])->save();

    $payload = publicDockerfilePayload();
    $payload['build_pack'] = 'android';
    $payload['name'] = 'android-app';

    $this->withToken($this->token)
        ->postJson('/api/v1/applications/public', $payload)
        ->assertCreated()
        ->assertJsonStructure(['uuid']);
});

it('publishes Android availability on Pro and Enterprise plans', function () {
    $this->withToken($this->token)
        ->getJson('/api/v1/plan')
        ->assertOk()
        ->assertJsonPath('plans.0.id', 'free')
        ->assertJsonPath('plans.0.android', false)
        ->assertJsonPath('plans.1.id', 'pro')
        ->assertJsonPath('plans.1.android', true)
        ->assertJsonPath('plans.2.id', 'enterprise')
        ->assertJsonPath('plans.2.android', true);
});
