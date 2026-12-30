<?php

use App\Models\InstanceSettings;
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
    session(['currentTeam' => $this->team]);
});

it('returns the role of the user in the current team', function () {
    $owner = User::factory()->create();
    $this->team->members()->attach($owner->id, ['role' => 'owner']);
    $owner->forceFill(['current_team_id' => $this->team->id])->save();

    $this->withToken($owner->createToken('space-profile-owner', ['*'])->plainTextToken)
        ->getJson('/api/v1/space/profile')
        ->assertOk()
        ->assertJsonPath('team.id', $this->team->id)
        ->assertJsonPath('team.role', 'owner');
});

it('returns a member role for a team member', function () {
    $member = User::factory()->create();
    $this->team->members()->attach($member->id, ['role' => 'member']);
    $member->forceFill(['current_team_id' => $this->team->id])->save();

    $this->withToken($member->createToken('space-profile-member', ['read'])->plainTextToken)
        ->getJson('/api/v1/space/profile')
        ->assertOk()
        ->assertJsonPath('team.role', 'member');
});
