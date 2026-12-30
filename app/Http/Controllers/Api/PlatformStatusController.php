<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Queue;

class PlatformStatusController extends Controller
{
    public function show(): JsonResponse
    {
        $components = [];

        $components[] = $this->component('api', 'API', true);
        $components[] = $this->component('database', 'Database', $this->check(fn () => DB::select('select 1')));
        $components[] = $this->component('cache', 'Cache', $this->check(function (): bool {
            Cache::put('space.status.ping', 'ok', 30);

            return Cache::get('space.status.ping') === 'ok';
        }));
        $components[] = $this->component('queue', 'Deploy queue', $this->check(fn () => Queue::size() >= 0));

        $ok = collect($components)->every(fn (array $component) => $component['status'] === 'operational');

        return response()->json([
            'ok' => $ok,
            'status' => $ok ? 'operational' : 'degraded',
            'components' => $components,
            'version' => config('constants.coolify.version'),
            'updated_at' => now()->toIso8601String(),
        ]);
    }

    /**
     * @return array{id: string, name: string, status: string}
     */
    private function component(string $id, string $name, bool $ok): array
    {
        return [
            'id' => $id,
            'name' => $name,
            'status' => $ok ? 'operational' : 'degraded',
        ];
    }

    private function check(callable $callback): bool
    {
        try {
            return (bool) $callback();
        } catch (\Throwable) {
            return false;
        }
    }
}
