<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\SpaceSpeedAudit;
use App\Support\SpaceResources;
use App\Support\SpaceSpeedInsights;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use InvalidArgumentException;

class SpaceSpeedInsightsController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $teamId = (int) (getTeamIdFromToken() ?? 0);
        $applications = SpaceResources::applications($request)
            ->orderBy('name')
            ->limit(50)
            ->get(['id', 'uuid', 'name', 'status', 'fqdn', 'space_owner_id']);

        $latest = SpaceSpeedAudit::query()
            ->where('team_id', $teamId)
            ->whereIn('application_uuid', $applications->pluck('uuid'))
            ->latest()
            ->get()
            ->unique('application_uuid')
            ->keyBy('application_uuid');

        $rows = $applications->map(function ($application) use ($latest): array {
            $audit = $latest->get($application->uuid);

            return [
                'uuid' => $application->uuid,
                'name' => $application->name,
                'status' => $application->status,
                'fqdn' => $application->fqdn,
                'latest' => $audit,
                'recommendations' => $audit ? SpaceSpeedInsights::recommendations($audit) : [],
            ];
        })->values();

        return response()->json([
            'applications' => $rows,
            'summary' => [
                'applications' => $rows->count(),
                'measured' => $rows->filter(fn (array $row): bool => $row['latest'] !== null)->count(),
                'average_score' => $rows->pluck('latest.score')->filter(fn ($score): bool => $score !== null)->avg(),
                'fast' => $rows->filter(fn (array $row): bool => ($row['latest']->score ?? 0) >= 90)->count(),
                'needs_work' => $rows->filter(fn (array $row): bool => $row['latest'] !== null && $row['latest']->score < 70)->count(),
            ],
        ]);
    }

    public function show(Request $request, string $uuid): JsonResponse
    {
        $application = SpaceResources::application($request, $uuid);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        return response()->json($this->payload($application->uuid, $application->name, $application->fqdn));
    }

    public function run(Request $request, string $uuid): JsonResponse
    {
        $application = SpaceResources::application($request, $uuid);
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $data = $request->validate([
            'url' => ['nullable', 'string', 'max:2048'],
        ]);

        try {
            SpaceSpeedInsights::run($application, (int) (getTeamIdFromToken() ?? 0), $data['url'] ?? null);
        } catch (InvalidArgumentException $exception) {
            return response()->json([
                'message' => $exception->getMessage(),
                'errors' => ['url' => [$exception->getMessage()]],
            ], 422);
        }

        return response()->json($this->payload($application->uuid, $application->name, $application->fqdn), 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function payload(string $uuid, string $name, ?string $fqdn): array
    {
        $teamId = (int) (getTeamIdFromToken() ?? 0);
        $history = SpaceSpeedAudit::query()
            ->where('team_id', $teamId)
            ->where('application_uuid', $uuid)
            ->latest()
            ->limit(20)
            ->get();

        $latest = $history->first();

        return [
            'application' => [
                'uuid' => $uuid,
                'name' => $name,
                'fqdn' => $fqdn,
            ],
            'latest' => $latest,
            'history' => $history,
            'recommendations' => $latest ? SpaceSpeedInsights::recommendations($latest) : [],
            'region' => (string) config('space.speed_region', 'global'),
        ];
    }
}
