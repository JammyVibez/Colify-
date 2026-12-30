<?php

use App\Models\Application;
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
    config(['app.maintenance.driver' => 'file']);

    InstanceSettings::unguarded(fn () => InstanceSettings::firstOrCreate(['id' => 0], ['is_api_enabled' => true]));

    $this->team = Team::factory()->create();
    $this->user = User::factory()->create();
    $this->team->members()->attach($this->user->id, ['role' => 'owner']);
    session(['currentTeam' => $this->team]);

    $this->token = $this->user->createToken('domain-generation-test', ['*'])->plainTextToken;
    $this->server = Server::factory()->create(['team_id' => $this->team->id]);
    $this->project = Project::factory()->create(['team_id' => $this->team->id]);
    $this->environment = Environment::factory()->create(['project_id' => $this->project->id]);

    Queue::fake();
});

function createApplicationWithName(string $name): Application
{
    $repo = str($name)->slug()->toString() ?: 'app';
    $response = test()->withHeaders([
        'Authorization' => 'Bearer '.test()->token,
        'Content-Type' => 'application/json',
    ])->postJson('/api/v1/applications/public', [
        'project_uuid' => test()->project->uuid,
        'environment_uuid' => test()->environment->uuid,
        'server_uuid' => test()->server->uuid,
        'git_repository' => 'https://gitlab.com/space-tests/'.$repo,
        'git_branch' => 'main',
        'build_pack' => 'railpack',
        'name' => $name,
    ]);

    $response->assertCreated();

    return Application::query()->whereUuid($response->json('uuid'))->firstOrFail();
}

it('builds the automatic domain from the application name', function () {
    $application = createApplicationWithName('My Cool App');

    expect($application->fqdn)
        ->toStartWith('https://')
        ->toContain('my-cool-app.')
        ->not->toContain($application->uuid);
});

it('adds a suffix when another application already uses the name', function () {
    $first = createApplicationWithName('Landing Page');
    $second = createApplicationWithName('Landing Page');

    expect($first->fqdn)->toContain('landing-page.');
    expect($second->fqdn)->toContain('landing-page-2.');
});
