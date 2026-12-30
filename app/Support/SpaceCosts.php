<?php

namespace App\Support;

use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Models\SpaceBudget;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * Transparent monthly cost estimates for a Space workspace. The figures are
 * estimates for the resources that Coolify manages, not an invoice.
 */
final class SpaceCosts
{
    private const APP_CENTS = 500;

    private const DATABASE_CENTS = 900;

    private const SERVICE_CENTS = 400;

    private const SERVER_CENTS = 1200;

    private const BUILD_MINUTE_CENTS = 1;

    public static function budget(int $teamId): ?SpaceBudget
    {
        return SpaceBudget::query()->where('team_id', $teamId)->first();
    }

    /**
     * @return array<string, mixed>
     */
    public static function estimate(User $user, int $teamId): array
    {
        $plan = SpacePlans::forUser($user);
        $planPrice = SpacePlans::PLANS[$plan]['price'] ?? 0;
        $projects = Project::query()->where('team_id', $teamId)->get();
        $applications = Application::query()->where('team_id', $teamId)->count();
        $databases = $projects->sum(fn (Project $project) => $project->databases()->count());
        $services = Service::query()
            ->whereHas('environment.project', fn ($query) => $query->where('team_id', $teamId))
            ->count();
        $servers = Server::query()->where('team_id', $teamId)->count();

        $deployments = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->where('created_at', '>=', now()->startOfMonth())
            ->get();
        $buildSeconds = 0;
        foreach ($deployments as $deployment) {
            $start = $deployment->deploy_started_at ?? $deployment->created_at;
            $end = $deployment->finished_at;
            if ($start && $end && $end->greaterThan($start)) {
                $buildSeconds += $start->diffInSeconds($end);
            }
        }
        $buildMinutes = (int) ceil($buildSeconds / 60);

        $lineItems = [
            self::line('plan', SpacePlans::PLANS[$plan]['label'] ?? ucfirst($plan).' plan', 1, (int) round(((float) $planPrice) * 100)),
            self::line('applications', 'Applications', $applications, self::APP_CENTS),
            self::line('databases', 'Databases', $databases, self::DATABASE_CENTS),
            self::line('services', 'Services', $services, self::SERVICE_CENTS),
            self::line('servers', 'Servers', $servers, self::SERVER_CENTS),
            self::line('build_minutes', 'Build minutes this month', $buildMinutes, self::BUILD_MINUTE_CENTS),
        ];
        $lineItems = array_values(array_filter($lineItems, fn (array $item): bool => $item['quantity'] > 0));
        $subtotal = array_sum(array_column($lineItems, 'total_cents'));

        $budget = self::budget($teamId);
        $monthlyBudget = $budget?->monthly_budget_cents ?: (int) round(((float) $planPrice) * 100);
        $spendCap = $budget?->spend_cap_cents;
        $alertPercent = $budget?->alert_percent ?? 80;
        $forecast = self::forecast($lineItems, $subtotal, $buildMinutes);

        return [
            'currency' => 'USD',
            'plan' => $plan,
            'line_items' => $lineItems,
            'subtotal_cents' => $subtotal,
            'forecast_cents' => $forecast,
            'budget' => [
                'monthly_budget_cents' => $monthlyBudget,
                'spend_cap_cents' => $spendCap,
                'alert_percent' => $alertPercent,
                'used_percent' => $monthlyBudget > 0 ? round(($subtotal / $monthlyBudget) * 100, 1) : 0,
                'remaining_cents' => max(0, $monthlyBudget - $subtotal),
                'cap_reached' => $spendCap !== null && $subtotal >= $spendCap,
            ],
            'suggestions' => self::suggestions($applications, $databases, $buildMinutes, $servers),
            'generated_at' => now()->toIso8601String(),
        ];
    }

    public static function capExceeded(User $user, int $teamId): bool
    {
        $budget = self::budget($teamId);
        if (! $budget || $budget->spend_cap_cents === null) {
            return false;
        }

        $estimate = self::estimate($user, $teamId);

        return $estimate['subtotal_cents'] >= $budget->spend_cap_cents;
    }

    public static function capResponse(): JsonResponse
    {
        return response()->json([
            'message' => 'This workspace reached its monthly spend cap. Raise the cap in Usage to deploy again.',
            'error' => 'This workspace reached its monthly spend cap. Raise the cap in Usage to deploy again.',
            'code' => 'spend_cap_reached',
        ], 403);
    }

    /**
     * @return array{id: string, label: string, quantity: int, unit_cents: int, total_cents: int}
     */
    private static function line(string $id, string $label, int $quantity, int $unitCents): array
    {
        return [
            'id' => $id,
            'label' => $label,
            'quantity' => $quantity,
            'unit_cents' => $unitCents,
            'total_cents' => $quantity * $unitCents,
        ];
    }

    /**
     * @param  list<array{id: string, total_cents: int}>  $lineItems
     */
    private static function forecast(array $lineItems, int $subtotal, int $buildMinutes): int
    {
        $fixed = array_sum(array_map(
            fn (array $item): int => $item['id'] === 'build_minutes' ? 0 : $item['total_cents'],
            $lineItems,
        ));
        $day = max(1, now()->day);
        $projectedBuilds = (int) ceil($buildMinutes * (now()->daysInMonth / $day));

        return $fixed + ($projectedBuilds * self::BUILD_MINUTE_CENTS);
    }

    /**
     * @return list<string>
     */
    private static function suggestions(int $applications, int $databases, int $buildMinutes, int $servers): array
    {
        $suggestions = [];
        if ($applications > 10 && $buildMinutes > 120) {
            $suggestions[] = 'Enable dependency and Docker layer caching to cut build minutes.';
        }
        if ($databases > 0 && $servers === 0) {
            $suggestions[] = 'Databases are running without a dedicated server. Confirm the destination before scaling.';
        }
        if ($applications > 25) {
            $suggestions[] = 'Archive applications with no deployments in the last 30 days to lower the estimate.';
        }
        if ($suggestions === []) {
            $suggestions[] = 'Your workspace is within its plan. Add a spend cap to keep the next deploy predictable.';
        }

        return $suggestions;
    }
}
