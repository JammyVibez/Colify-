<?php

namespace App\Http\Middleware;

use App\Support\SpacePlans;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Server creation is an operator action. Self-serve Space accounts, including
 * Pro and team admins, can deploy to the managed server but cannot add hosts.
 */
class EnsureSpaceAdmin
{
    public function handle(Request $request, Closure $next): Response
    {
        $user = $request->user();

        if ($user && SpacePlans::isSpaceAccount($user) && ! $user->canAccessSystemResources()) {
            return response()->json([
                'message' => 'Only a platform admin can add servers. Contact Space support to connect a host.',
                'error' => 'Only a platform admin can add servers. Contact Space support to connect a host.',
                'code' => 'admin_only',
            ], 403);
        }

        return $next($request);
    }
}
