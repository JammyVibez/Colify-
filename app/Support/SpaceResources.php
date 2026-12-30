<?php

namespace App\Support;

use App\Models\Application;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

final class SpaceResources
{
    /**
     * Applications that the signed-in user can manage in the current team.
     * Space resources live in the root team and are filtered by their owner
     * unless the user can read every system resource.
     */
    public static function applications(Request $request): Builder
    {
        $teamId = (int) (getTeamIdFromToken() ?? 0);

        return Application::ownedByCurrentTeamAPI($teamId)
            ->when($teamId === 0 && ! $request->user()->canAccessSystemResources(), function (Builder $query) use ($request): void {
                $query->where('space_owner_id', $request->user()->id);
            });
    }

    public static function application(Request $request, string $uuid): ?Application
    {
        return self::applications($request)->where('uuid', $uuid)->first();
    }
}
