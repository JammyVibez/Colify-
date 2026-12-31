<?php

use App\Actions\Application\GetRollbackImages;
use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\ApplicationPreview;
use App\Models\EnvironmentVariable;
use App\Models\GithubApp;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Models\SpaceBudget;
use App\Models\StandaloneDocker;
use App\Models\StandalonePostgresql;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

function spaceOpsRegister(string $email = 'ops@example.com'): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'Ops Customer',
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

    Team::query()->forceCreate([
        'id' => 0,
        'name' => 'Platform Team',
        'personal_team' => true,
        'show_boarding' => false,
    ]);

    (new User)->forceFill([
        'id' => 0,
        'name' => 'Platform Owner',
        'email' => 'owner@example.com',
        'password' => bcrypt('Password1!@'),
    ])->save();
});

it('shows a transparent monthly cost estimate', function () {
    [$response] = spaceOpsRegister();

    $this->withToken($response->json('token'))
        ->getJson('/api/v1/space/ops/cost')
        ->assertOk()
        ->assertJsonPath('currency', 'USD')
        ->assertJsonPath('plan', 'free')
        ->assertJsonStructure([
            'line_items' => [['id', 'label', 'quantity', 'unit_cents', 'total_cents']],
            'subtotal_cents',
            'forecast_cents',
            'budget' => ['monthly_budget_cents', 'alert_percent', 'used_percent', 'cap_reached'],
            'suggestions',
        ]);
});

it('counts applications in the cost estimate without a team column on applications', function () {
    [$response, $user] = spaceOpsRegister('cost-app@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Cost Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    Application::factory()->create([
        'name' => 'cost-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/cost')
        ->assertOk()
        ->assertJsonPath('line_items.1.id', 'applications')
        ->assertJsonPath('line_items.1.quantity', 1);
});

it('reports application usage without a team column on applications', function () {
    [$response, $user] = spaceOpsRegister('usage-app@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Usage Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    Application::factory()->create([
        'name' => 'usage-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->getJson('/api/v1/usage')
        ->assertOk()
        ->assertJsonPath('usage.applications', 1);
});

it('lets a team admin set a budget and spend cap', function () {
    [$response, $user] = spaceOpsRegister();

    $this->withToken($response->json('token'))
        ->patchJson('/api/v1/space/ops/budget', [
            'monthly_budget_cents' => 5000,
            'spend_cap_cents' => 9000,
            'alert_percent' => 75,
        ])
        ->assertOk()
        ->assertJsonPath('budget.monthly_budget_cents', 5000)
        ->assertJsonPath('budget.spend_cap_cents', 9000)
        ->assertJsonPath('budget.alert_percent', 75);

    $teamId = $user->teams()->where('teams.id', '!=', 0)->value('teams.id');
    $budget = SpaceBudget::query()->where('team_id', $teamId)->firstOrFail();
    expect($budget->monthly_budget_cents)->toBe(5000);
});

it('creates, tests, acknowledges, and deletes an alert rule', function () {
    [$response] = spaceOpsRegister();
    $token = $response->json('token');

    $created = $this->withToken($token)->postJson('/api/v1/space/ops/alerts', [
        'name' => 'Deploy failures',
        'type' => 'deploy_failed',
        'channels' => ['email'],
        'enabled' => true,
    ])->assertCreated()->assertJsonPath('name', 'Deploy failures');

    $uuid = $created->json('uuid');
    expect($uuid)->not->toBeNull();

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/alerts/{$uuid}/test")
        ->assertOk()
        ->assertJsonPath('event.title', 'Test alert for Deploy failures');

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/alerts')
        ->assertOk()
        ->assertJsonCount(1, 'rules')
        ->assertJsonCount(1, 'events');

    $eventUuid = $this->withToken($token)->getJson('/api/v1/space/ops/alerts')->json('events.0.uuid');
    $this->withToken($token)
        ->postJson("/api/v1/space/ops/alerts/events/{$eventUuid}/acknowledge")
        ->assertOk()
        ->assertJsonPath('acknowledged_at', fn ($value) => $value !== null);

    $this->withToken($token)
        ->deleteJson("/api/v1/space/ops/alerts/{$uuid}")
        ->assertOk();

    $this->withToken($token)->getJson('/api/v1/space/ops/alerts')->assertJsonCount(0, 'rules');
});

it('saves a replica count for an application in the team', function () {
    [$response, $user] = spaceOpsRegister();
    $token = $response->json('token');

    $this->withToken($token)
        ->postJson('/api/v1/projects', ['name' => 'Ops Project'])
        ->assertCreated();

    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();

    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->patchJson("/api/v1/space/ops/applications/{$application->uuid}/scale", ['replicas' => 3])
        ->assertOk()
        ->assertJsonPath('application.replicas', 3);

    expect($application->fresh()->swarm_replicas)->toBe(3);
});

it('imports a pasted dotenv file into an application', function () {
    [$response, $user] = spaceOpsRegister();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Env Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/env", [
            'env' => "DATABASE_URL=postgres://space:secret@db:5432/app\n# comment\nexport STRIPE_KEY=\"sk_live_123\"\nEMPTY=\n",
        ])
        ->assertOk()
        ->assertJsonPath('imported', 3);

    $variables = EnvironmentVariable::query()
        ->where('resourceable_type', $application->getMorphClass())
        ->where('resourceable_id', $application->id)
        ->where('is_preview', false)
        ->pluck('value', 'key');

    expect($variables['DATABASE_URL'])->toBe('postgres://space:secret@db:5432/app')
        ->and($variables['STRIPE_KEY'])->toBe('sk_live_123')
        ->and($variables['EMPTY'])->toBe('');
});

it('enables auto deploy and creates a signed GitHub push webhook', function () {
    $created = false;
    Http::fake(function ($request) use (&$created) {
        if ($request->method() === 'GET') {
            return Http::response($created ? [[
                'id' => 123,
                'active' => true,
                'events' => ['push'],
                'config' => ['url' => config('app.url').'/webhooks/source/github/events/manual'],
            ]] : [], 200);
        }

        $created = true;

        return Http::response(['id' => 123, 'active' => true, 'events' => ['push']], 201);
    });

    [$response, $user] = spaceOpsRegister('autodeploy@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Auto Deploy Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'git_repository' => 'octocat/hello-world',
        'git_branch' => 'main',
        'source_type' => GithubApp::class,
        'source_id' => 0,
    ]);
    $application->settings()->update(['is_auto_deploy_enabled' => false]);
    $user->forceFill(['space_github_token' => str_repeat('a', 30)])->save();
    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/auto-deploy", ['enabled' => true])
        ->assertOk()
        ->assertJsonPath('enabled', true)
        ->assertJsonPath('provider', 'github')
        ->assertJsonPath('repository', 'octocat/hello-world')
        ->assertJsonPath('branch_note', 'Space deploys pushes to main. Pushes to any other branch are ignored.')
        ->assertJsonPath('webhook.configured', true);

    expect($application->fresh()->settings->is_auto_deploy_enabled)->toBeTrue();

    Http::assertSent(function ($request) use ($application) {
        return $request->method() === 'POST'
            && $request->url() === 'https://api.github.com/repos/octocat/hello-world/hooks'
            && $request['config']['secret'] === $application->fresh()->manual_webhook_secret_github
            && $request['config']['url'] === config('app.url').'/webhooks/source/github/events/manual';
    });
});

it('enables auto deploy for a GitHub App application without a user token', function () {
    Http::fake();

    [$response, $user] = spaceOpsRegister('autodeploy-app@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Auto Deploy App'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'git_repository' => 'octocat/hello-world',
        'git_branch' => 'main',
        'source_type' => GithubApp::class,
        'source_id' => 0,
    ]);
    $application->settings()->update(['is_auto_deploy_enabled' => false]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/auto-deploy", ['enabled' => true])
        ->assertOk()
        ->assertJsonPath('enabled', true)
        ->assertJsonPath('github_connected', true)
        ->assertJsonPath('webhook.configured', true)
        ->assertJsonPath('webhook.managed_by', 'github-app');

    expect($application->fresh()->settings->is_auto_deploy_enabled)->toBeTrue();
    Http::assertNothingSent();
});

it('disables auto deploy without calling GitHub', function () {
    Http::fake();

    [$response, $user] = spaceOpsRegister('autodeploy-off@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Auto Deploy Off'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'git_repository' => 'octocat/hello-world',
        'git_branch' => 'main',
    ]);
    $application->settings()->update(['is_auto_deploy_enabled' => true]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/auto-deploy", ['enabled' => false])
        ->assertOk()
        ->assertJsonPath('enabled', false);

    expect($application->fresh()->settings->is_auto_deploy_enabled)->toBeFalse();
    Http::assertNothingSent();
});

it('removes the GitHub push webhook when auto deploy is disabled', function () {
    $deleted = false;
    Http::fake(function ($request) use (&$deleted) {
        if ($request->method() === 'GET') {
            return Http::response([[
                'id' => 321,
                'active' => true,
                'events' => ['push'],
                'config' => ['url' => config('app.url').'/webhooks/source/github/events/manual'],
            ]], 200);
        }
        $deleted = true;

        return Http::response([], 204);
    });

    [$response, $user] = spaceOpsRegister('autodeploy-delete@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Auto Deploy Delete'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'git_repository' => 'octocat/hello-world',
        'git_branch' => 'main',
        'source_type' => GithubApp::class,
        'source_id' => 0,
    ]);
    $application->settings()->update(['is_auto_deploy_enabled' => true]);
    $user->forceFill(['space_github_token' => str_repeat('b', 30)])->save();

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/auto-deploy", ['enabled' => false])
        ->assertOk()
        ->assertJsonPath('enabled', false);

    expect($deleted)->toBeTrue();
    Http::assertSent(fn ($request) => $request->method() === 'DELETE'
        && $request->url() === 'https://api.github.com/repos/octocat/hello-world/hooks/321');
});

it('refuses to enable auto deploy without a connected GitHub account', function () {
    [$response, $user] = spaceOpsRegister('autodeploy-no-github@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Auto Deploy No GitHub'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'git_repository' => 'octocat/hello-world',
        'git_branch' => 'main',
    ]);
    $application->settings()->update(['is_auto_deploy_enabled' => false]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/auto-deploy", ['enabled' => true])
        ->assertUnprocessable()
        ->assertJsonPath('message', 'Connect GitHub in Settings so Space can create the push webhook for this repository.');

    expect($application->fresh()->settings->is_auto_deploy_enabled)->toBeFalse();
});

it('recovers the latest previous release in one request', function () {
    Queue::fake();

    [$response, $user] = spaceOpsRegister();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Recovery Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $server = Server::factory()->create(['team_id' => $user->teams()->first()->id]);
    $destination = StandaloneDocker::factory()->create([
        'server_id' => $server->id,
        'network' => 'space-test-'.strtolower((string) str()->random(8)),
    ]);
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'destination_id' => $destination->id,
        'destination_type' => StandaloneDocker::class,
        'docker_registry_image_name' => 'ghcr.io/space/app',
        'space_owner_id' => $user->id,
    ]);

    $this->mock(GetRollbackImages::class, function ($mock): void {
        $mock->shouldReceive('handle')->once()->andReturn([
            'current' => 'v2',
            'images' => [
                ['tag' => 'v2', 'is_current' => true, 'source' => 'registry'],
                ['tag' => 'v1', 'is_current' => false, 'source' => 'registry'],
            ],
        ]);
    });

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/recover")
        ->assertCreated()
        ->assertJsonPath('commit', 'v1')
        ->assertJsonPath('application_uuid', $application->uuid);

    expect($application->deployment_queue()->where('rollback', true)->where('commit', 'v1')->exists())->toBeTrue();
});

it('rejects preview data for a preview that does not belong to the application', function () {
    [$response, $user] = spaceOpsRegister();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Preview Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/previews/42/data", [
            'database_uuid' => 'does-not-exist',
        ])
        ->assertNotFound();
});

it('lets the AI assistant scale an application', function () {
    [$response, $user] = spaceOpsRegister();
    $user->forceFill(['space_plan' => 'pro'])->save();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Assistant Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'name' => 'my-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->postJson('/api/v1/space/assistant', ['prompt' => 'scale my-app to 4'])
        ->assertOk()
        ->assertJsonPath('action', 'scale')
        ->assertJsonPath('data.replicas', 4);

    expect($application->fresh()->swarm_replicas)->toBe(4);
});

it('clones a database into a preview environment variable', function () {
    Queue::fake();

    [$response, $user] = spaceOpsRegister();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Preview Data Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $environment = $project->environments()->firstOrFail();
    $server = Server::factory()->create(['team_id' => $user->teams()->first()->id]);
    $destination = StandaloneDocker::factory()->create([
        'server_id' => $server->id,
        'network' => 'space-test-'.strtolower((string) str()->random(8)),
    ]);

    $application = Application::factory()->create([
        'environment_id' => $environment->id,
        'destination_id' => $destination->id,
        'destination_type' => StandaloneDocker::class,
        'space_owner_id' => $user->id,
    ]);
    $preview = ApplicationPreview::create([
        'application_id' => $application->id,
        'pull_request_id' => 42,
        'pull_request_html_url' => 'https://github.com/space/app/pull/42',
        'git_type' => 'github',
    ]);

    $database = StandalonePostgresql::query()->create([
        'name' => 'main-db',
        'uuid' => new_public_id(),
        'environment_id' => $environment->id,
        'destination_id' => $destination->id,
        'destination_type' => StandaloneDocker::class,
        'image' => 'postgres:15-alpine',
        'postgres_user' => 'space',
        'postgres_password' => 'secret',
        'postgres_db' => 'app',
        'status' => 'running',
    ]);

    $this->withToken($token)
        ->postJson("/api/v1/space/ops/applications/{$application->uuid}/previews/42/data", [
            'database_uuid' => $database->uuid,
            'env_key' => 'DATABASE_URL',
            'clone_data' => false,
            'redeploy' => false,
        ])
        ->assertCreated()
        ->assertJsonPath('env_key', 'DATABASE_URL')
        ->assertJsonPath('preview.pull_request_id', 42);

    $variable = EnvironmentVariable::query()
        ->where('resourceable_type', $application->getMorphClass())
        ->where('resourceable_id', $application->id)
        ->where('key', 'DATABASE_URL')
        ->where('is_preview', true)
        ->firstOrFail();

    expect($variable->value)->toStartWith('postgres://space:secret@')
        ->and($variable->value)->toEndWith('/app')
        ->and($preview->refresh()->status)->not->toBeNull();
});

it('lets the AI assistant open a preview and recover the latest release', function () {
    Queue::fake();

    [$response, $user] = spaceOpsRegister();
    $user->forceFill(['space_plan' => 'pro'])->save();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Assistant Ops Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $server = Server::factory()->create(['team_id' => $user->teams()->first()->id]);
    $destination = StandaloneDocker::factory()->create([
        'server_id' => $server->id,
        'network' => 'space-test-'.strtolower((string) str()->random(8)),
    ]);
    $application = Application::factory()->create([
        'name' => 'ops-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'destination_id' => $destination->id,
        'destination_type' => StandaloneDocker::class,
        'space_owner_id' => $user->id,
    ]);
    ApplicationPreview::create([
        'application_id' => $application->id,
        'pull_request_id' => 77,
        'pull_request_html_url' => 'https://github.com/space/app/pull/77',
        'git_type' => 'github',
    ]);

    $this->withToken($token)
        ->postJson('/api/v1/space/assistant', ['prompt' => 'preview ops-app 77'])
        ->assertOk()
        ->assertJsonPath('action', 'preview')
        ->assertJsonPath('data.pull_request_id', 77);

    $this->mock(GetRollbackImages::class, function ($mock): void {
        $mock->shouldReceive('handle')->once()->andReturn([
            'current' => 'v3',
            'images' => [
                ['tag' => 'v3', 'is_current' => true, 'source' => 'registry'],
                ['tag' => 'v2', 'is_current' => false, 'source' => 'registry'],
            ],
        ]);
    });

    $this->withToken($token)
        ->postJson('/api/v1/space/assistant', ['prompt' => 'recover ops-app'])
        ->assertOk()
        ->assertJsonPath('action', 'rollback')
        ->assertJsonPath('data.commit', 'v2');
});

it('includes services in the live snapshot without selecting a virtual status column', function () {
    [$response, $user] = spaceOpsRegister('live-service@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Live Service Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $environment = $project->environments()->firstOrFail();

    Service::factory()->create([
        'name' => 'live-service',
        'environment_id' => $environment->id,
    ]);

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/live?once=1')
        ->assertOk()
        ->assertJsonCount(1, 'services')
        ->assertJsonPath('services.0.name', 'live-service');
});

it('returns the dashboard overview and recent deployments in one request each', function () {
    [$response, $user] = spaceOpsRegister('overview@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Overview Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'name' => 'overview-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
        'status' => 'running:healthy',
    ]);

    Service::factory()->create([
        'name' => 'overview-service',
        'environment_id' => $project->environments()->firstOrFail()->id,
    ]);

    ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-overview-1',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'finished',
        'commit' => 'abcdef123456',
        'commit_message' => 'Ship the overview',
        'finished_at' => now(),
    ]);

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/overview')
        ->assertOk()
        ->assertJsonPath('team.name', $project->team->name)
        ->assertJsonCount(1, 'applications')
        ->assertJsonPath('applications.0.name', 'overview-app')
        ->assertJsonCount(1, 'services')
        ->assertJsonPath('services.0.name', 'overview-service')
        ->assertJsonCount(1, 'projects')
        ->assertJsonPath('projects.0.environments.0.name', 'production')
        ->assertJsonCount(24, 'activity')
        ->assertJsonPath('activity.23.deploys', 1)
        ->assertJsonCount(1, 'deployments')
        ->assertJsonPath('deployments.0.application_name', 'overview-app');

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/deployments?limit=10')
        ->assertOk()
        ->assertJsonCount(1, 'deployments')
        ->assertJsonPath('deployments.0.application_uuid', $application->uuid);
});

it('reports deployment stage, queue position, and the log tail', function () {
    [$response, $user] = spaceOpsRegister('progress@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Progress Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'name' => 'progress-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $base = now();
    $this->travelTo($base->copy()->subMinutes(3));
    ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-running-1',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'in_progress',
        'commit' => '1111111',
        'deploy_started_at' => now(),
    ]);

    $this->travelTo($base->copy()->subMinutes(2));
    $queued = ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-queued-1',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'queued',
        'commit' => '2222222',
        'logs' => json_encode([
            ['output' => 'Cloning repository', 'type' => 'stdout', 'hidden' => false],
            ['output' => 'Installing dependencies', 'type' => 'stdout', 'hidden' => false],
            ['output' => 'secret', 'type' => 'stdout', 'hidden' => true],
        ]),
    ]);

    $this->travelTo($base->copy()->subMinute());
    ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-queued-2',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'queued',
        'commit' => '3333333',
    ]);

    $this->travelTo($base);

    $progress = $this->withToken($token)
        ->getJson("/api/v1/space/ops/deployments/{$queued->deployment_uuid}/stream?once=1")
        ->assertOk()
        ->assertJsonPath('uuid', 'deploy-queued-1')
        ->assertJsonPath('status', 'queued')
        ->assertJsonPath('stage', 'queued')
        ->assertJsonPath('is_final', false)
        ->assertJsonPath('queue.position', 1)
        ->assertJsonPath('queue.ahead', 0)
        ->assertJsonPath('queue.queued', 2)
        ->assertJsonPath('queue.reason', 'Waiting for the current build of progress-app to finish.')
        ->assertJsonPath('latest_log', 'Installing dependencies')
        ->assertJsonPath('log_count', 3)
        ->assertJsonCount(3, 'logs');

    expect($progress->json('elapsed_seconds'))->toBeGreaterThanOrEqual(120)->toBeLessThanOrEqual(122);

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/overview')
        ->assertOk()
        ->assertJsonPath('build_queue.running', 1)
        ->assertJsonPath('build_queue.queued', 2);
});

it('ends a deployment stream when the build is final', function () {
    [$response, $user] = spaceOpsRegister('progress-final@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Final Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'name' => 'final-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $base = now();
    $this->travelTo($base->copy()->subMinutes(2));
    $deployment = ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-final-1',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'in_progress',
        'deploy_started_at' => now(),
    ]);

    $this->travelTo($base);
    $deployment->update(['status' => 'finished', 'finished_at' => $base]);

    $progress = $this->withToken($token)
        ->getJson("/api/v1/space/ops/deployments/{$deployment->deployment_uuid}/stream?once=1")
        ->assertOk()
        ->assertJsonPath('stage', 'live')
        ->assertJsonPath('is_final', true)
        ->assertJsonPath('queue.position', null);

    expect($progress->json('elapsed_seconds'))->toBeGreaterThanOrEqual(120)->toBeLessThanOrEqual(122);
});

it('does not expose deployment progress from another team', function () {
    [$response, $user] = spaceOpsRegister('progress-other@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Private Project'])->assertCreated();
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $application = Application::factory()->create([
        'name' => 'private-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);
    $deployment = ApplicationDeploymentQueue::query()->create([
        'application_id' => (string) $application->id,
        'deployment_uuid' => 'deploy-private-1',
        'application_name' => $application->name,
        'server_id' => 0,
        'status' => 'queued',
    ]);

    [$otherResponse] = spaceOpsRegister('progress-intruder@example.com');

    $this->app['auth']->forgetGuards();

    $this->withToken($otherResponse->json('token'))
        ->getJson("/api/v1/space/ops/deployments/{$deployment->deployment_uuid}/stream?once=1")
        ->assertNotFound();

    $this->app['auth']->forgetGuards();
    $this->withHeaders(['Authorization' => ''])
        ->getJson("/api/v1/space/ops/deployments/{$deployment->deployment_uuid}/stream?once=1")
        ->assertUnauthorized();
});

it('does not return dashboard resources from another team', function () {
    [$response, $user] = spaceOpsRegister('overview-other@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Own Project'])->assertCreated();

    $otherTeam = Team::query()->create(['name' => 'Other Team', 'personal_team' => true, 'show_boarding' => false]);
    $otherProject = Project::query()->create([
        'name' => 'Other Project',
        'team_id' => $otherTeam->id,
        'space_owner_id' => $user->id,
    ]);
    Application::factory()->create([
        'name' => 'other-app',
        'environment_id' => $otherProject->environments()->firstOrFail()->id,
        'space_owner_id' => $user->id,
    ]);

    $this->withToken($token)
        ->getJson('/api/v1/space/ops/overview')
        ->assertOk()
        ->assertJsonCount(1, 'projects')
        ->assertJsonPath('projects.0.name', 'Own Project')
        ->assertJsonCount(0, 'applications');
});
