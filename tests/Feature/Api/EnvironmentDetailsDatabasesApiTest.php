<?php

use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\StandaloneDocker;
use App\Models\StandalonePostgresql;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

uses(RefreshDatabase::class);

it('lists every standalone database type in the environment details', function () {
    InstanceSettings::forceCreate(['id' => 0, 'is_api_enabled' => true]);

    $team = Team::factory()->create();
    $user = User::factory()->create();
    $team->members()->attach($user->id, ['role' => 'owner']);
    session(['currentTeam' => $team]);

    $token = $user->createToken('environment-details-test', ['read']);
    $token->accessToken->forceFill(['team_id' => $team->id])->save();

    $server = Server::factory()->create(['team_id' => $team->id]);
    $destination = StandaloneDocker::where('server_id', $server->id)->firstOrFail();
    $project = Project::factory()->create(['team_id' => $team->id]);
    $environment = $project->environments()->firstOrFail();

    StandalonePostgresql::create([
        'environment_id' => $environment->id,
        'destination_id' => $destination->id,
        'destination_type' => $destination->getMorphClass(),
        'name' => 'environment-details-db',
        'image' => 'postgres:17-alpine',
        'postgres_user' => 'postgres',
        'postgres_password' => 'password',
        'postgres_db' => 'postgres',
    ]);

    $this->withToken($token->plainTextToken)
        ->getJson("/api/v1/projects/{$project->uuid}/{$environment->uuid}")
        ->assertOk()
        ->assertJsonCount(1, 'databases')
        ->assertJsonPath('databases.0.name', 'environment-details-db')
        ->assertJsonCount(1, 'postgresqls');
});
