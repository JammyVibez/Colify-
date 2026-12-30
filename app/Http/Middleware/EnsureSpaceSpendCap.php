<?php

namespace App\Http\Middleware;

use App\Support\SpaceCosts;
use App\Support\SpacePlans;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureSpaceSpendCap
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();
        $teamId = getTeamIdFromToken();

        if ($user && $teamId && SpacePlans::isSpaceAccount($user) && SpaceCosts::capExceeded($user, (int) $teamId)) {
            return SpaceCosts::capResponse();
        }

        return $next($request);
    }
}
