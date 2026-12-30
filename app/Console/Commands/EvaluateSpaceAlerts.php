<?php

namespace App\Console\Commands;

use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\ScheduledDatabaseBackupExecution;
use App\Models\Server;
use App\Models\SpaceAlertEvent;
use App\Models\SpaceAlertRule;
use App\Models\User;
use App\Support\SpaceCosts;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Http;

class EvaluateSpaceAlerts extends Command
{
    protected $signature = 'space:alerts';

    protected $description = 'Evaluate Space alert rules and record notifications';

    public function handle(): int
    {
        SpaceAlertRule::query()
            ->where('enabled', true)
            ->where(function ($query) {
                $query->whereNull('last_triggered_at')
                    ->orWhere('last_triggered_at', '<=', now()->subMinutes(5));
            })
            ->each(function (SpaceAlertRule $rule): void {
                if ($rule->last_triggered_at && $rule->last_triggered_at->greaterThan(now()->subMinutes($rule->window_minutes))) {
                    return;
                }

                [$triggered, $title, $body, $metadata, $severity] = $this->evaluate($rule);
                if (! $triggered) {
                    return;
                }

                $event = SpaceAlertEvent::query()->create([
                    'team_id' => $rule->team_id,
                    'rule_id' => $rule->id,
                    'severity' => $severity,
                    'title' => $title,
                    'body' => $body,
                    'metadata' => $metadata,
                ]);
                $rule->update(['last_triggered_at' => now()]);
                $this->deliver($rule, $event);
                $this->info("{$rule->name}: {$title}");
            });

        return self::SUCCESS;
    }

    /**
     * @return array{0: bool, 1: string, 2: string, 3: array<string, mixed>, 4: string}
     */
    private function evaluate(SpaceAlertRule $rule): array
    {
        return match ($rule->type) {
            'deploy_failed' => $this->deployFailed($rule),
            'deploy_succeeded' => $this->deploySucceeded($rule),
            'server_offline' => $this->serverOffline($rule),
            'backup_failed' => $this->backupFailed($rule),
            'budget_threshold' => $this->budgetThreshold($rule),
            'metric_threshold' => $this->metricThreshold($rule),
            default => [false, '', '', [], 'warning'],
        };
    }

    private function deployFailed(SpaceAlertRule $rule): array
    {
        $query = ApplicationDeploymentQueue::ownedByTeam($rule->team_id)
            ->where('status', 'failed')
            ->where('created_at', '>=', now()->subMinutes($rule->window_minutes));
        $deployment = $query->latest('id')->first();

        return $deployment
            ? [true, 'Deployment failed: '.$deployment->application_name, 'The latest deploy of '.$deployment->application_name.' failed.', ['deployment_uuid' => $deployment->deployment_uuid], 'critical']
            : [false, '', '', [], 'warning'];
    }

    private function deploySucceeded(SpaceAlertRule $rule): array
    {
        $deployment = ApplicationDeploymentQueue::ownedByTeam($rule->team_id)
            ->where('status', 'finished')
            ->where('created_at', '>=', now()->subMinutes($rule->window_minutes))
            ->latest('id')
            ->first();

        return $deployment
            ? [true, 'Deployment ready: '.$deployment->application_name, $deployment->application_name.' is live.', ['deployment_uuid' => $deployment->deployment_uuid], 'info']
            : [false, '', '', [], 'warning'];
    }

    private function serverOffline(SpaceAlertRule $rule): array
    {
        $server = Server::query()
            ->where('team_id', $rule->team_id)
            ->get()
            ->first(fn (Server $server): bool => ! $server->isFunctional());

        return $server
            ? [true, 'Server offline: '.$server->name, 'Space cannot reach '.$server->name.'.', ['server_uuid' => $server->uuid], 'critical']
            : [false, '', '', [], 'warning'];
    }

    private function backupFailed(SpaceAlertRule $rule): array
    {
        $execution = ScheduledDatabaseBackupExecution::query()
            ->whereHas('scheduledDatabaseBackup', fn ($query) => $query->where('team_id', $rule->team_id))
            ->where('status', 'failed')
            ->where('created_at', '>=', now()->subMinutes($rule->window_minutes))
            ->latest('id')
            ->first();

        return $execution
            ? [true, 'Backup failed', 'A scheduled database backup failed.', ['execution_id' => $execution->id], 'critical']
            : [false, '', '', [], 'warning'];
    }

    private function budgetThreshold(SpaceAlertRule $rule): array
    {
        $user = User::query()
            ->whereHas('teams', fn ($query) => $query->where('teams.id', $rule->team_id))
            ->orderBy('id')
            ->first();
        if (! $user) {
            return [false, '', '', [], 'warning'];
        }

        $estimate = SpaceCosts::estimate($user, $rule->team_id);
        $percent = (float) ($estimate['budget']['used_percent'] ?? 0);
        $threshold = (float) ($rule->threshold ?? 80);

        return $percent >= $threshold
            ? [true, 'Budget at '.$percent.'%', 'The estimated monthly cost reached '.$percent.'% of the workspace budget.', ['used_percent' => $percent], 'warning']
            : [false, '', '', [], 'warning'];
    }

    private function metricThreshold(SpaceAlertRule $rule): array
    {
        if (! $rule->target_uuid) {
            return [false, '', '', [], 'warning'];
        }

        $application = Application::query()->where('uuid', $rule->target_uuid)->first();
        if (! $application) {
            return [false, '', '', [], 'warning'];
        }
        $server = $application->destination?->server;
        if (! $server || ! $server->isMetricsEnabled()) {
            return [false, '', '', [], 'warning'];
        }

        $metric = $rule->metric ?: 'cpu';
        $value = match ($metric) {
            'memory' => collect($application->getMemoryMetrics(5))->last()[1] ?? null,
            default => collect($application->getCpuMetrics(5))->last()[1] ?? null,
        };
        if ($value === null) {
            return [false, '', '', [], 'warning'];
        }
        $threshold = (float) ($rule->threshold ?? 80);
        $triggered = match ($rule->comparator ?? 'gt') {
            'gte' => $value >= $threshold,
            'lt' => $value < $threshold,
            'lte' => $value <= $threshold,
            default => $value > $threshold,
        };

        return $triggered
            ? [true, ucfirst($metric).' threshold reached', $application->name.' reported '.round((float) $value, 1).' against a threshold of '.$threshold.'.', ['application_uuid' => $application->uuid, 'value' => $value], 'warning']
            : [false, '', '', [], 'warning'];
    }

    private function deliver(SpaceAlertRule $rule, SpaceAlertEvent $event): void
    {
        $channels = $rule->channels ?? [];
        if (! in_array('webhook', $channels, true) || ! $rule->webhook_url) {
            return;
        }
        if (! filter_var($rule->webhook_url, FILTER_VALIDATE_URL)) {
            return;
        }

        try {
            Http::timeout(8)->post($rule->webhook_url, [
                'event' => $event->title,
                'body' => $event->body,
                'severity' => $event->severity,
                'team_id' => $rule->team_id,
            ]);
        } catch (\Throwable) {
            // Alerts must not stop the scheduler.
        }
    }
}
