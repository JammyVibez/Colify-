<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * Sends browser requests for the legacy Coolify UI pages to the Space
 * frontend. The backend keeps handling API, webhook, OAuth, terminal, and
 * download routes. Disable with SPACE_REDIRECT_UI=false.
 */
class RedirectToSpace
{
    /**
     * Backend paths that must never redirect to Space.
     *
     * @var array<int, string>
     */
    private const BACKEND_PATHS = [
        'api/*',
        'webhooks/*',
        'sanctum/*',
        'broadcasting/*',
        'auth/*',
        'email/*',
        'verify',
        'invitations/*',
        'terminal/*',
        'realtime',
        'download/*',
        'upload/*',
        'storage/*',
        'profile/avatar',
        'project/*/icon',
        'team/*/avatar',
        'team/members/*/avatar',
        'build/*',
        'js/*',
        'svgs/*',
        'vendor/*',
        '.well-known/*',
        'up',
        '*.png',
        '*.svg',
        '*.ico',
        '*.css',
        '*.js',
        '*.webmanifest',
        'robots.txt',
        'favicon.ico',
    ];

    public function handle(Request $request, Closure $next): Response
    {
        $spaceUrl = rtrim((string) config('space.url'), '/');

        if (! config('space.redirect_ui') || $spaceUrl === '') {
            return $next($request);
        }

        if (! in_array($request->method(), ['GET', 'HEAD'], true)) {
            return $next($request);
        }

        if ($request->expectsJson() || $request->ajax()) {
            return $next($request);
        }

        foreach (self::BACKEND_PATHS as $pattern) {
            if ($request->is($pattern)) {
                return $next($request);
            }
        }

        $path = trim($request->path(), '/');
        $query = $request->getQueryString();

        // Old password reset links carry the token in the path. Space reads it from the query.
        if (str_starts_with($path, 'reset-password/')) {
            $token = rawurldecode(substr($path, strlen('reset-password/')));

            return redirect()->away($spaceUrl.'/reset-password?'.http_build_query(array_filter([
                'token' => $token,
                'email' => $request->query('email'),
            ])));
        }

        $allowedPaths = (array) config('space.paths', []);
        $target = in_array($path, $allowedPaths, true) ? $spaceUrl.($path !== '' ? '/'.$path : '') : $spaceUrl;

        return redirect()->away($target.($query ? '?'.$query : ''));
    }
}
