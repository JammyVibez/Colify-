<?php

use App\Models\InstanceSettings;
use App\Models\PrivateKey;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;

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
    $this->user = User::factory()->create();
    $this->team->members()->attach($this->user->id, ['role' => 'owner']);
    session(['currentTeam' => $this->team]);
    $this->token = $this->user->createToken('space-servers-test', ['*'])->plainTextToken;
});

it('creates one managed SSH key per team for cloud servers', function () {
    $first = $this->withToken($this->token)
        ->postJson('/api/v1/space/servers/ssh-key')
        ->assertOk()
        ->assertJsonStructure(['uuid', 'name', 'public_key'])
        ->assertJsonPath('name', 'Space managed cloud servers');

    $second = $this->withToken($this->token)
        ->postJson('/api/v1/space/servers/ssh-key')
        ->assertOk();

    expect($second->json('uuid'))->toBe($first->json('uuid'));
    expect(PrivateKey::query()->where('team_id', $this->team->id)->count())->toBe(1);
    expect($first->json())->not->toHaveKey('private_key');
});

it('does not let a team member create a managed SSH key', function () {
    $member = User::factory()->create();
    $this->team->members()->attach($member->id, ['role' => 'member']);
    $memberToken = $member->createToken('space-servers-member', ['*'])->plainTextToken;

    $this->withToken($memberToken)
        ->postJson('/api/v1/space/servers/ssh-key')
        ->assertForbidden();
});
