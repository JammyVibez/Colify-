<?php

use App\Jobs\DeleteResourceJob;
use App\Models\Application;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Models\StandaloneDocker;
use App\Models\StandalonePostgresql;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Queue;

uses(RefreshDatabase::class);

beforeEach(function () {
    InstanceSettings::forceCreate(['id' => 0, 'is_api_enabled' => true]);
    Queue::fake();

    $this->team = Team::factory()->create();
    $this->user = User::factory()->create();
    $this->team->members()->attach($this->user->id, ['role' => 'owner']);
    session(['currentTeam' => $this->team]);

    $token = $this->user->createToken('project-delete-test', ['delete']);
    $token->accessToken->forceFill(['team_id' => $this->team->id])->save();
    $this->token = $token->plainTextToken;
});

it('deletes an empty project', function () {
    $project = Project::factory()->create(['team_id' => $this->team->id]);

    $this->withToken($this->token)
        ->deleteJson("/api/v1/projects/{$project->uuid}")
        ->assertOk()
        ->assertJsonPath('message', 'Project deleted.')
        ->assertJsonPath('deleted.applications', 0);

    expect(Project::query()->whereKey($project->id)->exists())->toBeFalse();
});

it('refuses to delete a project with resources unless resources are included', function () {
    $project = Project::factory()->create(['team_id' => $this->team->id]);
    $environment = $project->environments()->firstOrFail();
    Application::factory()->create([
        'environment_id' => $environment->id,
    ]);

    $this->withToken($this->token)
        ->deleteJson("/api/v1/projects/{$project->uuid}")
        ->assertBadRequest()
        ->assertJsonPath('message', 'Project has resources. Retry with delete_resources=true to delete them with the project.');

    expect(Project::query()->whereKey($project->id)->exists())->toBeTrue();
});

it('does not let a team member delete a project', function () {
    $member = User::factory()->create();
    $this->team->members()->attach($member->id, ['role' => 'member']);
    $memberToken = $member->createToken('project-delete-member-test', ['delete']);
    $memberToken->accessToken->forceFill(['team_id' => $this->team->id])->save();

    $project = Project::factory()->create(['team_id' => $this->team->id]);

    $this->withToken($memberToken->plainTextToken)
        ->deleteJson("/api/v1/projects/{$project->uuid}")
        ->assertForbidden();

    expect(Project::query()->whereKey($project->id)->exists())->toBeTrue();
});

it('accepts delete_resources in the json body used by Space', function () {
    $project = Project::factory()->create(['team_id' => $this->team->id]);
    $environment = $project->environments()->firstOrFail();
    Application::factory()->create(['environment_id' => $environment->id]);

    $this->withToken($this->token)
        ->deleteJson("/api/v1/projects/{$project->uuid}", ['delete_resources' => true])
        ->assertOk()
        ->assertJsonPath('deleted.applications', 1);

    expect(Project::query()->whereKey($project->id)->exists())->toBeFalse();
});

it('deletes a project with its applications, databases, and services', function () {
    $server = Server::factory()->create(['team_id' => $this->team->id]);
    $destination = StandaloneDocker::where('server_id', $server->id)->firstOrFail();
    $project = Project::factory()->create(['team_id' => $this->team->id]);
    $environment = $project->environments()->firstOrFail();
    $destinationAttributes = [
        'environment_id' => $environment->id,
        'destination_id' => $destination->id,
        'destination_type' => $destination->getMorphClass(),
    ];

    $application = Application::factory()->create($destinationAttributes);
    $service = Service::factory()->create($destinationAttributes + ['server_id' => $server->id]);
    $database = StandalonePostgresql::create($destinationAttributes + [
        'name' => 'project-delete-db',
        'image' => 'postgres:17-alpine',
        'postgres_user' => 'postgres',
        'postgres_password' => 'password',
        'postgres_db' => 'postgres',
    ]);

    $this->withToken($this->token)
        ->deleteJson("/api/v1/projects/{$project->uuid}?delete_resources=1")
        ->assertOk()
        ->assertJsonPath('message', 'Project and its resources deleted.')
        ->assertJsonPath('deleted.applications', 1)
        ->assertJsonPath('deleted.databases', 1)
        ->assertJsonPath('deleted.services', 1);

    expect(Project::query()->whereKey($project->id)->exists())->toBeFalse()
        ->and(Application::query()->whereKey($application->id)->exists())->toBeFalse()
        ->and(Service::query()->whereKey($service->id)->exists())->toBeFalse()
        ->and(StandalonePostgresql::query()->whereKey($database->id)->exists())->toBeFalse();

    Queue::assertPushed(DeleteResourceJob::class, 3);
});
