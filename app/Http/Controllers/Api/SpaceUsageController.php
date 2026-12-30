<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Support\SpacePlans;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpaceUsageController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }

        $user = $request->user();
        $plan = SpacePlans::forUser($user);
        $definition = SpacePlans::PLANS[$plan] ?? SpacePlans::PLANS['free'];

        $projects = Project::query()->where('team_id', $teamId)->get();
        $applications = Application::query()->where('team_id', $teamId)->count();
        $services = Service::query()
            ->whereHas('environment.project', fn ($query) => $query->where('team_id', $teamId))
            ->count();
        $servers = Server::query()->where('team_id', $teamId)->count();
        $databases = $projects->sum(fn (Project $project) => $project->databases()->count());

        $deployments = ApplicationDeploymentQueue::ownedByTeam((int) $teamId)
            ->where('created_at', '>=', now()->subDays(30))
            ->get();

        $buildSeconds = 0;
        $successful = 0;
        $failed = 0;
        foreach ($deployments as $deployment) {
            if ($deployment->status === 'finished') {
                $successful++;
            }
            if ($deployment->status === 'failed') {
                $failed++;
            }

            $start = $deployment->deploy_started_at ?? $deployment->created_at;
            $end = $deployment->finished_at;
            if ($start && $end && $end->greaterThan($start)) {
                $buildSeconds += $start->diffInSeconds($end);
            }
        }

        $totalDeployments = $deployments->count();
        $successRate = $totalDeployments > 0 ? round(($successful / $totalDeployments) * 100, 1) : null;

        return response()->json([
            'plan' => $plan,
            'plan_label' => $definition['label'] ?? ucfirst($plan),
            'price' => $definition['price'] ?? null,
            'period' => $definition['period'] ?? 'month',
            'limits' => [
                'applications' => $definition['applications'] ?? null,
                'projects' => $definition['projects'] ?? null,
            ],
            'usage' => [
                'applications' => $applications,
                'projects' => $projects->count(),
                'databases' => $databases,
                'services' => $services,
                'servers' => $servers,
            ],
            'deployments' => [
                'total' => $totalDeployments,
                'successful' => $successful,
                'failed' => $failed,
                'success_rate' => $successRate,
                'build_minutes' => round($buildSeconds / 60, 1),
                'window_days' => 30,
            ],
            'generated_at' => now()->toIso8601String(),
        ]);
    }
}
