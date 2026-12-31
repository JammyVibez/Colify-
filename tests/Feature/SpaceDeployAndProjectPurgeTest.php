<?php

use App\Jobs\DeleteProjectJob;
use App\Jobs\DockerCleanupJob;
use App\Models\Application;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Models\StandaloneDocker;
use App\Models\StandalonePostgresql;
use App\Models\Team;
use App\Models\User;
use App\Support\SpaceDeployer;
use App\Support\SpaceGithub;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

beforeEach(function () {
    Server::flushIdentityMap();
    InstanceSettings::unguarded(fn () => InstanceSettings::firstOrCreate(['id' => 0]));

    $this->team = Team::factory()->create();
    $this->user = User::factory()->create(['space_plan' => 'free']);
    $this->team->members()->attach($this->user->id, ['role' => 'owner']);
    $this->project = Project::factory()->create([
        'team_id' => $this->team->id,
        'space_owner_id' => $this->user->id,
    ]);
});

it('lets a Space account deploy to the shared platform server by its masked uuid', function () {
    $platform = Server::factory()->make(['team_id' => 0, 'name' => 'Space Cloud']);
    $platform->forceFill(['id' => 0])->save();

    $selected = SpaceDeployer::selectedServer($this->project, $platform->uuid, $this->user);

    expect($selected->id)->toBe(0)
        ->and($selected->team_id)->toBe(0);
});

it('does not let a Space account use a server from another team', function () {
    $otherTeam = Team::factory()->create();
    $otherServer = Server::factory()->create(['team_id' => $otherTeam->id]);

    expect(fn () => SpaceDeployer::selectedServer($this->project, $otherServer->uuid, $this->user))
        ->toThrow(RuntimeException::class, 'The selected server is not available in this workspace.');
});

it('purges a project, its resources, and its backups from the server', function () {
    Queue::fake();
    Process::fake();

    $server = Server::factory()->create(['team_id' => $this->team->id]);
    $destination = StandaloneDocker::where('server_id', $server->id)->firstOrFail();
    $environment = $this->project->environments()->firstOrFail();
    $destinationAttributes = [
        'environment_id' => $environment->id,
        'destination_id' => $destination->id,
        'destination_type' => $destination->getMorphClass(),
    ];

    $application = Application::factory()->create($destinationAttributes);
    $service = Service::factory()->create($destinationAttributes + ['server_id' => $server->id]);
    $database = StandalonePostgresql::create($destinationAttributes + [
        'name' => 'purge-me-db',
        'image' => 'postgres:17-alpine',
        'postgres_user' => 'postgres',
        'postgres_password' => 'password',
        'postgres_db' => 'postgres',
    ]);

    (new DeleteProjectJob($this->project->id))->handle();

    expect(Project::query()->whereKey($this->project->id)->exists())->toBeFalse()
        ->and(Application::withTrashed()->whereKey($application->id)->exists())->toBeFalse()
        ->and(Service::withTrashed()->whereKey($service->id)->exists())->toBeFalse()
        ->and(StandalonePostgresql::withTrashed()->whereKey($database->id)->exists())->toBeFalse();

    Queue::assertPushed(DockerCleanupJob::class);
});

it('creates a signed GitHub push webhook for a repository', function () {
    Http::fake([
        'https://api.github.com/repos/octocat/hello-world/hooks*' => Http::sequence()
            ->push([], 200)
            ->push(['id' => 42, 'active' => true], 201),
    ]);

    SpaceGithub::ensureRepositoryWebhook('token', 'octocat/hello-world', 'webhook-secret');

    Http::assertSent(fn ($request) => $request->method() === 'POST'
        && $request->url() === 'https://api.github.com/repos/octocat/hello-world/hooks'
        && $request['config']['url'] === config('app.url').'/webhooks/source/github/events/manual'
        && $request['config']['secret'] === 'webhook-secret'
        && $request['events'] === ['push']);
});
