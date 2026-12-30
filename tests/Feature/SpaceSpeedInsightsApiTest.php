<?php

use App\Models\Application;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\SpaceSpeedAudit;
use App\Models\StandaloneDocker;
use App\Models\Team;
use App\Models\User;
use App\Rules\SafeWebhookUrl;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function spaceSpeedUser(string $email = 'speed@example.com'): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'Speed Customer',
        'email' => $email,
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    return [$response, User::query()->where('email', $email)->firstOrFail()];
}

function spaceSpeedApplication(User $user, string $fqdn): Application
{
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $teamId = (int) $user->teams()->where('teams.id', '!=', 0)->value('teams.id');
    $server = Server::factory()->create(['team_id' => $teamId, 'ip' => '203.0.113.10']);
    $destination = StandaloneDocker::factory()->create([
        'server_id' => $server->id,
        'network' => 'space-speed-'.strtolower((string) str()->random(8)),
    ]);

    return Application::factory()->create([
        'name' => 'speed-app',
        'environment_id' => $project->environments()->firstOrFail()->id,
        'destination_id' => $destination->id,
        'destination_type' => StandaloneDocker::class,
        'space_owner_id' => $user->id,
        'fqdn' => $fqdn,
    ]);
}

beforeEach(function () {
    config()->set('app.maintenance.store', 'array');
    config()->set('constants.coolify.self_hosted', true);
    Cache::flush();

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

    SafeWebhookUrl::resolveHostsUsing(fn (): array => ['93.184.216.34']);
});

afterEach(function () {
    SafeWebhookUrl::resolveHostsUsing(null);
});

it('runs a speed audit and stores a score with history', function () {
    [$response, $user] = spaceSpeedUser();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Speed Project'])->assertCreated();
    $application = spaceSpeedApplication($user, 'https://app.space-test.dev');

    Http::fake([
        'https://app.space-test.dev' => Http::response(str_repeat('a', 150_000), 200, [
            'Content-Type' => 'text/html',
            'Cache-Control' => 'public, max-age=60',
            'Content-Encoding' => 'br',
            'Server' => 'nginx',
        ]),
    ]);

    $this->withToken($token)
        ->postJson("/api/v1/space/applications/{$application->uuid}/speed-insights/run")
        ->assertCreated()
        ->assertJsonPath('latest.url', 'https://app.space-test.dev')
        ->assertJsonPath('latest.status_code', 200)
        ->assertJsonPath('latest.content_encoding', 'br')
        ->assertJsonPath('latest.cache_control', 'public, max-age=60')
        ->assertJsonPath('latest.grade', fn ($value) => in_array($value, ['A', 'B', 'C', 'D', 'F'], true))
        ->assertJsonPath('history.0.application_uuid', $application->uuid)
        ->assertJsonPath('recommendations', fn ($value) => is_array($value) && $value !== []);

    expect(SpaceSpeedAudit::query()->where('application_uuid', $application->uuid)->count())->toBe(1);
});

it('returns the latest audit and history for an application', function () {
    [$response, $user] = spaceSpeedUser('speed-history@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'History Project'])->assertCreated();
    $application = spaceSpeedApplication($user, 'https://history.space-test.dev');

    Http::fake([
        'https://history.space-test.dev' => Http::response('ok', 200, ['Content-Type' => 'text/plain']),
    ]);

    $this->withToken($token)->postJson("/api/v1/space/applications/{$application->uuid}/speed-insights/run")->assertCreated();

    $this->withToken($token)
        ->getJson("/api/v1/space/applications/{$application->uuid}/speed-insights")
        ->assertOk()
        ->assertJsonPath('latest.application_uuid', $application->uuid)
        ->assertJsonCount(1, 'history');

    $this->withToken($token)
        ->getJson('/api/v1/space/speed-insights')
        ->assertOk()
        ->assertJsonPath('summary.applications', 1)
        ->assertJsonPath('summary.measured', 1)
        ->assertJsonPath('applications.0.uuid', $application->uuid);
});

it('does not audit a private or loopback target', function () {
    [$response, $user] = spaceSpeedUser('speed-private@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Private Speed Project'])->assertCreated();
    $application = spaceSpeedApplication($user, 'http://127.0.0.1:8080');

    $this->withToken($token)
        ->postJson("/api/v1/space/applications/{$application->uuid}/speed-insights/run")
        ->assertUnprocessable()
        ->assertJsonPath('message', fn ($value) => is_string($value) && $value !== '');
});

it('does not expose another user speed data', function () {
    [$ownerResponse, $owner] = spaceSpeedUser('speed-owner@example.com');
    $this->withToken($ownerResponse->json('token'))->postJson('/api/v1/projects', ['name' => 'Speed Private Project'])->assertCreated();
    $application = spaceSpeedApplication($owner, 'https://speed-private.space-test.dev');

    [$otherResponse] = spaceSpeedUser('speed-other@example.com');
    auth()->forgetGuards();

    $this->withToken($otherResponse->json('token'))
        ->getJson("/api/v1/space/applications/{$application->uuid}/speed-insights")
        ->assertNotFound();
});
