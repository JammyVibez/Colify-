<?php

namespace App\Mcp\Tools;

use App\Mcp\Concerns\BuildsResponse;
use App\Mcp\Concerns\ResolvesTeam;
use App\Models\SpaceAlertEvent;
use App\Models\SpaceAlertRule;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class ListSpaceAlerts extends Tool
{
    use BuildsResponse;
    use ResolvesTeam;

    protected string $name = 'list_space_alerts';

    protected string $description = 'List the Space alert rules and the latest alert events of the current team.';

    public function handle(Request $request): Response
    {
        if ($error = $this->ensureAbility($request, 'read', $this->name)) {
            return $error;
        }

        $teamId = $this->resolveTeamId($request);
        if (is_null($teamId)) {
            return $this->mcpError($request, 'Invalid token.');
        }

        $rules = SpaceAlertRule::query()
            ->where('team_id', $teamId)
            ->latest()
            ->get()
            ->map(fn (SpaceAlertRule $rule): array => [
                'uuid' => $rule->uuid,
                'name' => $rule->name,
                'type' => $rule->type,
                'target_type' => $rule->target_type,
                'target_uuid' => $rule->target_uuid,
                'metric' => $rule->metric,
                'comparator' => $rule->comparator,
                'threshold' => $rule->threshold,
                'window_minutes' => $rule->window_minutes,
                'channels' => $rule->channels,
                'enabled' => $rule->enabled,
                'last_triggered_at' => $rule->last_triggered_at?->toIso8601String(),
            ]);

        $events = SpaceAlertEvent::query()
            ->where('team_id', $teamId)
            ->latest()
            ->limit(30)
            ->get()
            ->map(fn (SpaceAlertEvent $event): array => [
                'uuid' => $event->uuid,
                'rule_uuid' => $event->rule?->uuid,
                'severity' => $event->severity,
                'title' => $event->title,
                'body' => $event->body,
                'acknowledged_at' => $event->acknowledged_at?->toIso8601String(),
                'created_at' => $event->created_at?->toIso8601String(),
            ]);

        return $this->mcpSuccess($request, $this->respond([
            'rules' => $rules,
            'events' => $events,
        ]));
    }

    public function schema(JsonSchema $schema): array
    {
        return [];
    }
}
