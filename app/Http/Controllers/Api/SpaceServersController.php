<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\PrivateKey;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/**
 * Helpers for provisioning cloud servers from Space. The provider endpoints do
 * the provisioning; this controller only supplies the SSH key that they need.
 */
class SpaceServersController extends Controller
{
    public function sshKey(Request $request): JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }

        $user = $request->user();
        if (! $user || ! $user->isAdminOfTeam((int) $teamId)) {
            return response()->json(['message' => 'Only team admins and owners can add cloud servers.'], 403);
        }

        $key = PrivateKey::query()
            ->where('team_id', $teamId)
            ->where('name', 'Space managed cloud servers')
            ->first();

        if (! $key) {
            $keyPair = generateSSHKey('ed25519');
            $key = PrivateKey::query()->create([
                'name' => 'Space managed cloud servers',
                'description' => 'Created by Space for cloud servers provisioned from the dashboard',
                'private_key' => $keyPair['private'],
                'is_git_related' => false,
                'team_id' => $teamId,
            ]);
        }

        return response()->json([
            'uuid' => $key->uuid,
            'name' => $key->name,
            'public_key' => $key->public_key,
        ]);
    }
}
