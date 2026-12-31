<?php

namespace App\Support;

use App\Enums\ApplicationDeploymentStatus;
use App\Models\ApplicationDeploymentQueue;
use App\Models\Server;
use Illuminate\Support\Carbon;

/**
 * The live state of one deployment: its queue position, elapsed time, current stage,
 * and the log tail. Build logs are already redacted and stored as JSON entries.
 */
final class SpaceDeploymentProgress
{
    private const LOG_TAIL = 400;

    public static function payload(ApplicationDeploymentQueue $deployment, bool $includeLogs = true): array
    {
        $deployment->loadMissing('application');
        $status = (string) $deployment->status;
        $queue = self::queueState($deployment);
        $logs = self::decodeLogs($deployment->logs);
        $startedAt = $deployment->deploy_started_at ?? $deployment->created_at;
        $endedAt = $deployment->finished_at ?? now();

        return [
            'uuid' => $deployment->deployment_uuid,
            'application_uuid' => $deployment->application?->uuid,
            'application_name' => $deployment->application_name,
            'status' => $status,
            'stage' => self::stage($status),
            'stage_label' => self::stageLabel($status),
            'is_final' => self::isFinal($status),
            'commit' => $deployment->commit,
            'commit_message' => $deployment->commit_message,
            'created_at' => optional($deployment->created_at)?->toIso8601String(),
            'started_at' => optional($deployment->deploy_started_at)?->toIso8601String(),
            'finished_at' => optional($deployment->finished_at)?->toIso8601String(),
            'updated_at' => optional($deployment->updated_at)?->toIso8601String(),
            'elapsed_seconds' => self::elapsedSeconds($startedAt, $endedAt),
            'queue' => $queue,
            'latest_log' => self::latestLog($logs),
            'log_count' => count($logs),
            'logs_truncated' => count($logs) > self::LOG_TAIL,
            'logs' => $includeLogs ? array_slice($logs, -self::LOG_TAIL) : null,
        ];
    }

    /**
     * Changes on the dashboard as builds start and finish. One query for the active rows and
     * one per server for the running build count.
     *
     * @return array{running: int, queued: int, capacity: int|null, slots_available: int|null, servers: array<int, array<string, mixed>>}
     */
    public static function queueSummary(int $teamId): array
    {
        $active = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->whereIn('status', [
                ApplicationDeploymentStatus::QUEUED->value,
                ApplicationDeploymentStatus::IN_PROGRESS->value,
            ])
            ->get(['id', 'application_id', 'server_id', 'status']);

        $serverIds = $active->pluck('server_id')->filter()->unique()->values();
        $servers = Server::query()
            ->with('settings:id,server_id,concurrent_builds')
            ->whereIn('id', $serverIds)
            ->get(['id', 'uuid', 'name']);

        $capacity = null;
        $runningSlots = 0;
        $serverRows = [];
        foreach ($servers as $server) {
            $slots = max(1, (int) ($server->settings?->concurrent_builds ?? 1));
            $capacity = ($capacity ?? 0) + $slots;
            $running = active_builds_on_server($server->id);
            $runningSlots += $running;
            $serverRows[] = [
                'uuid' => $server->uuid,
                'name' => $server->name,
                'running' => $running,
                'queued' => $active->where('server_id', $server->id)->where('status', ApplicationDeploymentStatus::QUEUED->value)->count(),
                'capacity' => $slots,
            ];
        }

        return [
            'running' => $active->where('status', ApplicationDeploymentStatus::IN_PROGRESS->value)->count(),
            'queued' => $active->where('status', ApplicationDeploymentStatus::QUEUED->value)->count(),
            'capacity' => $capacity,
            'slots_available' => $capacity === null ? null : max(0, $capacity - $runningSlots),
            'servers' => $serverRows,
        ];
    }

    private static function queueState(ApplicationDeploymentQueue $deployment): array
    {
        $status = (string) $deployment->status;
        $server = $deployment->server_id !== null ? Server::query()->with('settings:id,server_id,concurrent_builds')->find($deployment->server_id) : null;
        $capacity = $server?->settings?->concurrent_builds;
        $capacity = $capacity === null ? null : max(1, (int) $capacity);
        $running = $server ? active_builds_on_server($server->id) : 0;
        $queued = $deployment->server_id !== null
            ? ApplicationDeploymentQueue::query()
                ->where('server_id', $deployment->server_id)
                ->where('status', ApplicationDeploymentStatus::QUEUED->value)
                ->count()
            : 0;

        $ahead = 0;
        if ($status === ApplicationDeploymentStatus::QUEUED->value) {
            $ahead = ApplicationDeploymentQueue::query()
                ->where('server_id', $deployment->server_id)
                ->where('status', ApplicationDeploymentStatus::QUEUED->value)
                ->where(function ($query) use ($deployment): void {
                    $query->where('created_at', '<', $deployment->created_at)
                        ->orWhere(function ($sameTime) use ($deployment): void {
                            $sameTime->where('created_at', $deployment->created_at)
                                ->where('id', '<', $deployment->id);
                        });
                })
                ->count();
        }

        $currentBuildOnApplication = ApplicationDeploymentQueue::query()
            ->where('application_id', $deployment->application_id)
            ->where('pull_request_id', $deployment->pull_request_id)
            ->where('status', ApplicationDeploymentStatus::IN_PROGRESS->value)
            ->whereKeyNot($deployment->id)
            ->exists();

        $reason = match (true) {
            $status === ApplicationDeploymentStatus::QUEUED->value && $currentBuildOnApplication => 'Waiting for the current build of '.($deployment->application_name ?: 'this application').' to finish.',
            $status === ApplicationDeploymentStatus::QUEUED->value && $capacity !== null && $running >= $capacity => "All {$capacity} build ".($capacity === 1 ? 'slot is' : 'slots are').' busy. This build starts as soon as one frees up.',
            $status === ApplicationDeploymentStatus::QUEUED->value && $ahead === 0 => 'Next in line. No other queued build is ahead of this one.',
            $status === ApplicationDeploymentStatus::QUEUED->value => "{$ahead} ".($ahead === 1 ? 'build is' : 'builds are').' ahead in the queue.',
            $status === ApplicationDeploymentStatus::IN_PROGRESS->value => 'Build is running.',
            default => null,
        };

        return [
            'state' => self::queueStateLabel($status),
            'position' => $status === ApplicationDeploymentStatus::QUEUED->value ? $ahead + 1 : null,
            'ahead' => $ahead,
            'queued' => $queued,
            'running' => $running,
            'capacity' => $capacity,
            'slots_available' => $capacity === null ? null : max(0, $capacity - $running),
            'reason' => $reason,
        ];
    }

    private static function decodeLogs(?string $logs): array
    {
        if (blank($logs)) {
            return [];
        }

        try {
            $decoded = json_decode($logs, associative: true, flags: JSON_THROW_ON_ERROR | JSON_INVALID_UTF8_SUBSTITUTE);
        } catch (\JsonException) {
            return [];
        }

        return is_array($decoded) ? $decoded : [];
    }

    private static function latestLog(array $logs): ?string
    {
        foreach (array_reverse($logs) as $entry) {
            if (! is_array($entry) || ($entry['hidden'] ?? false) === true) {
                continue;
            }
            $output = trim((string) ($entry['output'] ?? ''));
            if ($output !== '') {
                return str($output)->limit(240)->toString();
            }
        }

        return null;
    }

    private static function elapsedSeconds(?Carbon $startedAt, Carbon $endedAt): int
    {
        if (! $startedAt) {
            return 0;
        }

        return (int) round(abs($startedAt->diffInSeconds($endedAt)));
    }

    private static function isFinal(string $status): bool
    {
        return ApplicationDeploymentStatus::tryFrom($status)?->isFinal() ?? false;
    }

    private static function stage(string $status): string
    {
        return match ($status) {
            ApplicationDeploymentStatus::QUEUED->value => 'queued',
            ApplicationDeploymentStatus::IN_PROGRESS->value => 'building',
            ApplicationDeploymentStatus::FINISHED->value => 'live',
            ApplicationDeploymentStatus::FAILED->value => 'failed',
            ApplicationDeploymentStatus::CANCELLED_BY_USER->value => 'cancelled',
            ApplicationDeploymentStatus::SKIPPED->value => 'skipped',
            default => 'unknown',
        };
    }

    private static function stageLabel(string $status): string
    {
        return match (self::stage($status)) {
            'queued' => 'Waiting for a build slot',
            'building' => 'Building',
            'live' => 'Live',
            'failed' => 'Failed',
            'cancelled' => 'Cancelled',
            'skipped' => 'Skipped',
            default => ucfirst($status),
        };
    }

    private static function queueStateLabel(string $status): string
    {
        return match ($status) {
            ApplicationDeploymentStatus::QUEUED->value => 'queued',
            ApplicationDeploymentStatus::IN_PROGRESS->value => 'building',
            default => self::stage($status),
        };
    }
}
