<?php

use App\Models\Application;
use App\Models\InstanceSettings;
use App\Models\Project;
use App\Models\Server;
use App\Models\StandaloneDocker;
use App\Models\Team;
use App\Models\User;
use App\Rules\SafeWebhookUrl;
use App\Support\SpaceDomains;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

uses(RefreshDatabase::class);

function spaceDomainsUser(string $email = 'domains@example.com'): array
{
    $response = test()->postJson('/api/v1/auth/register', [
        'name' => 'Domains Customer',
        'email' => $email,
        'password' => 'Password1!@',
        'password_confirmation' => 'Password1!@',
    ]);

    return [$response, User::query()->where('email', $email)->firstOrFail()];
}

function spaceDomainsApplication(User $user, string $fqdn): Application
{
    $project = Project::query()->where('space_owner_id', $user->id)->firstOrFail();
    $teamId = (int) $user->teams()->where('teams.id', '!=', 0)->value('teams.id');
    $server = Server::factory()->create(['team_id' => $teamId, 'ip' => '203.0.113.10']);
    $destination = StandaloneDocker::factory()->create([
        'server_id' => $server->id,
        'network' => 'space-domains-'.strtolower((string) str()->random(8)),
    ]);

    return Application::factory()->create([
        'name' => 'domain-app',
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
    SpaceDomains::resolveHostsUsing(null);
    SafeWebhookUrl::resolveHostsUsing(null);
});

it('verifies a domain that points at the application server', function () {
    [$response, $user] = spaceDomainsUser();
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Domains Project'])->assertCreated();
    $application = spaceDomainsApplication($user, 'https://app.space-test.dev');

    SpaceDomains::resolveHostsUsing(fn (string $host): array => $host === 'app.space-test.dev' ? ['203.0.113.10'] : []);
    Http::fake([
        'https://app.space-test.dev' => Http::response('<html>ok</html>', 200, ['Content-Type' => 'text/html']),
    ]);

    $this->withToken($token)
        ->getJson("/api/v1/space/applications/{$application->uuid}/domains?verify=1")
        ->assertOk()
        ->assertJsonPath('domains.0.host', 'app.space-test.dev')
        ->assertJsonPath('domains.0.dns.status', 'valid')
        ->assertJsonPath('domains.0.http.status', 'live')
        ->assertJsonPath('domains.0.overall', 'live')
        ->assertJsonPath('domains.0.is_primary', true)
        ->assertJsonPath('domains.0.records.0.type', 'A')
        ->assertJsonPath('domains.0.records.0.value', '203.0.113.10')
        ->assertJsonPath('summary.live', 1);
});

it('does not probe a domain until a check is requested', function () {
    [$response, $user] = spaceDomainsUser('cached-domain@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Cached Project'])->assertCreated();
    $application = spaceDomainsApplication($user, 'https://cached.space-test.dev');

    Http::fake();

    $this->withToken($token)
        ->getJson("/api/v1/space/applications/{$application->uuid}/domains")
        ->assertOk()
        ->assertJsonPath('domains.0.dns.status', 'unchecked')
        ->assertJsonPath('domains.0.overall', 'pending');

    Http::assertNothingSent();
});

it('shows a pending domain until its DNS record exists', function () {
    [$response, $user] = spaceDomainsUser('pending-domain@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Pending Project'])->assertCreated();
    $application = spaceDomainsApplication($user, 'https://pending.space-test.dev');

    SpaceDomains::resolveHostsUsing(fn (): array => []);
    Http::fake([
        'https://pending.space-test.dev' => Http::response('ok', 200),
    ]);

    $this->withToken($token)
        ->postJson("/api/v1/space/applications/{$application->uuid}/domains/verify", ['domain' => 'pending.space-test.dev'])
        ->assertOk()
        ->assertJsonPath('domains.0.dns.status', 'pending')
        ->assertJsonPath('domains.0.overall', 'pending');
});

it('reports a domain that points somewhere else', function () {
    [$response, $user] = spaceDomainsUser('wrong-domain@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Wrong Project'])->assertCreated();
    $application = spaceDomainsApplication($user, 'https://wrong.space-test.dev');

    SpaceDomains::resolveHostsUsing(fn (): array => ['198.51.100.9']);
    Http::fake([
        'https://wrong.space-test.dev' => Http::response('ok', 200),
    ]);

    $this->withToken($token)
        ->getJson("/api/v1/space/applications/{$application->uuid}/domains?verify=1")
        ->assertOk()
        ->assertJsonPath('domains.0.dns.status', 'misconfigured')
        ->assertJsonPath('domains.0.overall', 'action_required');
});

it('does not expose another user domain details', function () {
    [$ownerResponse, $owner] = spaceDomainsUser('domain-owner@example.com');
    $this->withToken($ownerResponse->json('token'))->postJson('/api/v1/projects', ['name' => 'Private Project'])->assertCreated();
    $application = spaceDomainsApplication($owner, 'https://private.space-test.dev');

    [$otherResponse] = spaceDomainsUser('domain-other@example.com');
    auth()->forgetGuards();

    $this->withToken($otherResponse->json('token'))
        ->getJson("/api/v1/space/applications/{$application->uuid}/domains")
        ->assertNotFound();
});

it('rejects verifying a domain that is not attached to the application', function () {
    [$response, $user] = spaceDomainsUser('attached-domain@example.com');
    $token = $response->json('token');

    $this->withToken($token)->postJson('/api/v1/projects', ['name' => 'Attached Project'])->assertCreated();
    $application = spaceDomainsApplication($user, 'https://attached.space-test.dev');

    $this->withToken($token)
        ->postJson("/api/v1/space/applications/{$application->uuid}/domains/verify", ['domain' => 'other.example.com'])
        ->assertUnprocessable()
        ->assertJsonPath('errors.domain.0', 'That domain is not attached to this application.');
});
