<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\Server;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MetricsController extends Controller
{
    private const MAX_MINUTES = 43200;

    public function server(Request $request, string $uuid): JsonResponse
    {
        $server = $this->serverForRequest($uuid);
        if ($server instanceof JsonResponse) {
            return $server;
        }

        $this->authorize('view', $server);
        $minutes = $this->minutes($request);

        if (! $server->isMetricsEnabled()) {
            return response()->json([
                'enabled' => false,
                'online' => false,
                'minutes' => $minutes,
                'series' => [],
                'current' => null,
                'message' => 'Metrics are not enabled for this server. Turn on Sentinel metrics in the server settings.',
            ]);
        }

        try {
            $server->prefetchMetrics(['cpu', 'memory', 'disk', 'load', 'network'], $minutes);
        } catch (\Throwable) {
            // A failed prefetch leaves the getters to answer null per metric.
        }

        $network = $this->safely(fn () => $server->getNetworkMetrics($minutes));

        return response()->json([
            'enabled' => true,
            'online' => true,
            'minutes' => $minutes,
            'series' => [
                'cpu' => $this->series($this->safely(fn () => $server->getCpuMetrics($minutes)), '%'),
                'memory' => $this->series($this->safely(fn () => $server->getMemoryMetrics($minutes)), '%'),
                'disk' => $this->series($this->safely(fn () => $server->getDiskMetrics($minutes)), '%'),
                'load' => $this->series($this->safely(fn () => $server->getLoadMetrics($minutes)), ''),
                'network_rx' => $this->series($network['rx'] ?? null, 'B/s'),
                'network_tx' => $this->series($network['tx'] ?? null, 'B/s'),
            ],
        ]);
    }

    public function application(Request $request, string $uuid): JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }

        $this->authorize('view', $application);
        $minutes = $this->minutes($request);

        $server = $application->destination?->server;
        if (! $server || ! $server->isMetricsEnabled()) {
            return response()->json([
                'enabled' => false,
                'online' => false,
                'minutes' => $minutes,
                'series' => [],
                'current' => null,
                'message' => 'Container metrics need Sentinel metrics on the application server.',
            ]);
        }

        try {
            $application->prefetchMetrics(['cpu', 'memory', 'network'], $minutes);
        } catch (\Throwable) {
            // A failed prefetch leaves the getters to answer null per metric.
        }

        $network = $this->safely(fn () => $application->getNetworkMetrics($minutes));

        return response()->json([
            'enabled' => true,
            'online' => true,
            'minutes' => $minutes,
            'series' => [
                'cpu' => $this->series($this->safely(fn () => $application->getCpuMetrics($minutes)), '%'),
                'memory' => $this->series($this->safely(fn () => $application->getMemoryMetrics($minutes)), 'MB'),
                'network_rx' => $this->series($network['rx'] ?? null, 'B/s'),
                'network_tx' => $this->series($network['tx'] ?? null, 'B/s'),
            ],
        ]);
    }

    private function serverForRequest(string $uuid): Server|JsonResponse
    {
        $teamId = getTeamIdFromToken();
        if (is_null($teamId)) {
            return invalidTokenResponse();
        }

        $server = Server::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $server) {
            return response()->json(['message' => 'Server not found.'], 404);
        }

        return $server;
    }

    private function minutes(Request $request): int
    {
        $minutes = (int) $request->query('minutes', 60);

        return min(max($minutes, 5), self::MAX_MINUTES);
    }

    /**
     * @param  array<int, array{0: int, 1: float}>|null  $points
     * @return array{points: array<int, array{0: int, 1: float}>, unit: string, current: float|null}
     */
    private function series(?array $points, string $unit): array
    {
        $points = array_values(array_filter($points ?? [], fn ($point): bool => is_array($point) && isset($point[0], $point[1])));
        $current = $points === [] ? null : (float) $points[count($points) - 1][1];

        return ['points' => $points, 'unit' => $unit, 'current' => $current];
    }

    /**
     * @template T
     *
     * @param  callable(): T  $callback
     * @return T|null
     */
    private function safely(callable $callback): mixed
    {
        try {
            return $callback();
        } catch (\Throwable) {
            return null;
        }
    }
}
