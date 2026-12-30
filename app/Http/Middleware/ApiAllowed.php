<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class ApiAllowed
{
    public function handle(Request $request, Closure $next): Response
    {
        if (isCloud()) {
            return $next($request);
        }

        // MCP write tools run REST routes internally; MCP has its own enable switch.
        $isMcpRestBridge = $request->attributes->get('mcp_rest_bridge') === true;

        if (! $isMcpRestBridge && instanceSettings()->is_api_enabled === false) {
            return response()->json(['success' => false, 'message' => 'API is disabled.'], 403);
        }

        if (filled($request->user()?->space_suspended_at)) {
            return response()->json(['success' => false, 'message' => 'This account is suspended. Contact support to restore it.'], 403);
        }

        return app(ApiIpAllowed::class)->handle($request, $next);
    }
}
