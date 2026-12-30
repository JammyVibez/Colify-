<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Support\SpaceDomains;
use App\Support\SpaceResources;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpaceDomainsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $verify = $request->boolean('verify');
        $applications = SpaceResources::applications($request)
            ->with(['destination.server'])
            ->orderBy('name')
            ->limit(50)
            ->get()
            ->map(fn ($application): array => SpaceDomains::overview($application, $verify))
            ->values();

        return response()->json([
            'applications' => $applications,
            'summary' => [
                'applications' => $applications->count(),
                'domains' => $applications->sum(fn (array $application): int => $application['summary']['total']),
                'live' => $applications->sum(fn (array $application): int => $application['summary']['live']),
                'pending' => $applications->sum(fn (array $application): int => $application['summary']['pending']),
                'action_required' => $applications->sum(fn (array $application): int => $application['summary']['action_required']),
            ],
            'verified' => $verify,
        ]);
    }

    public function show(Request $request, string $uuid): JsonResponse
    {
        $application = SpaceResources::application($request, $uuid);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $application->loadMissing('destination.server');

        return response()->json(SpaceDomains::overview($application, $request->boolean('verify')));
    }

    public function verifyDomain(Request $request, string $uuid): JsonResponse
    {
        $application = SpaceResources::application($request, $uuid);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $data = $request->validate([
            'domain' => ['nullable', 'string', 'max:255'],
        ]);

        $application->loadMissing('destination.server');
        $domains = SpaceDomains::normalizeDomains($application->fqdn);
        $requested = isset($data['domain']) ? SpaceDomains::hostFromDomain($data['domain']) : null;
        if (isset($data['domain']) && $requested === null) {
            return response()->json([
                'message' => 'That domain is not a valid hostname.',
                'errors' => ['domain' => ['That domain is not a valid hostname.']],
            ], 422);
        }

        $allowed = collect($domains)
            ->map(fn (string $domain): ?string => SpaceDomains::hostFromDomain($domain))
            ->filter()
            ->map(fn (string $host): string => strtolower($host));

        if ($requested !== null && ! $allowed->contains(strtolower($requested))) {
            return response()->json([
                'message' => 'That domain is not attached to this application.',
                'errors' => ['domain' => ['That domain is not attached to this application.']],
            ], 422);
        }

        foreach ($domains as $domain) {
            if ($requested === null || SpaceDomains::hostFromDomain($domain) === $requested) {
                SpaceDomains::forget($application, $domain);
            }
        }

        return response()->json(SpaceDomains::overview($application, true));
    }
}
