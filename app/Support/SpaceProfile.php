<?php

namespace App\Support;

use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\Project;
use App\Models\Team;
use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Profile, activity, streak, and XP for Space users. All values come from real
 * resources and deployments of the user.
 */
final class SpaceProfile
{
    public const XP_PER_LEVEL = 250;

    /**
     * Record that the user was active today and update the daily streak.
     */
    public static function touch(User $user): void
    {
        $today = Carbon::today();
        $last = $user->space_last_active_date ? Carbon::parse($user->space_last_active_date) : null;
        $streak = (int) ($user->space_streak ?? 0);

        if ($last === null || ! $last->isSameDay($today)) {
            $streak = $last !== null && $last->isSameDay($today->copy()->subDay()) ? $streak + 1 : 1;
            $user->forceFill([
                'space_streak' => $streak,
                'space_last_active_date' => $today->toDateString(),
            ])->save();
        }

        $xp = self::xpFor($user);
        if ((int) $user->space_xp !== $xp) {
            $user->forceFill(['space_xp' => $xp])->saveQuietly();
        }
    }

    public static function xpFor(User $user): int
    {
        $stats = self::stats($user);

        return 100
            + ($stats['applications'] * 50)
            + ($stats['projects'] * 25)
            + ($stats['deployments'] * 10)
            + ($stats['successful'] * 20);
    }

    /**
     * @return array{applications: int, projects: int, deployments: int, successful: int, failed: int, running: int}
     */
    public static function stats(User $user): array
    {
        $applicationIds = Application::query()
            ->where('space_owner_id', $user->id)
            ->pluck('id');

        $deployments = ApplicationDeploymentQueue::query()
            ->whereIn('application_id', $applicationIds->map(fn ($id) => (string) $id)->all());

        $total = (clone $deployments)->count();
        $successful = (clone $deployments)->where('status', 'finished')->count();
        $failed = (clone $deployments)->where('status', 'failed')->count();
        $running = Application::query()
            ->where('space_owner_id', $user->id)
            ->where('status', 'like', 'running%')
            ->count();

        return [
            'applications' => Application::query()->where('space_owner_id', $user->id)->count(),
            'projects' => Project::query()->where('space_owner_id', $user->id)->count(),
            'deployments' => $total,
            'successful' => $successful,
            'failed' => $failed,
            'running' => $running,
        ];
    }

    /**
     * @return list<array{date: string, count: int}>
     */
    public static function activity(User $user, int $days = 30): array
    {
        $since = Carbon::today()->subDays($days - 1);

        $applicationIds = Application::query()
            ->where('space_owner_id', $user->id)
            ->pluck('id')
            ->map(fn ($id) => (string) $id)
            ->all();

        $counts = collect();
        if ($applicationIds !== []) {
            $counts = DB::table('application_deployment_queues')
                ->selectRaw('DATE(created_at) as day, count(*) as total')
                ->whereIn('application_id', $applicationIds)
                ->where('created_at', '>=', $since->copy()->startOfDay())
                ->groupBy('day')
                ->pluck('total', 'day');
        }

        $activity = [];
        for ($i = $days - 1; $i >= 0; $i--) {
            $date = Carbon::today()->subDays($i)->toDateString();
            $activity[] = ['date' => $date, 'count' => (int) ($counts[$date] ?? 0)];
        }

        return $activity;
    }

    /**
     * @return array<string, mixed>
     */
    public static function payload(User $user, ?Team $team = null): array
    {
        $user->refresh();
        $stats = self::stats($user);
        $xp = self::xpFor($user);
        $level = intdiv($xp, self::XP_PER_LEVEL) + 1;
        $xpInLevel = $xp % self::XP_PER_LEVEL;
        $team ??= $user->teams->firstWhere('id', $user->current_team_id) ?? $user->teams->first();

        $applicationNames = Application::query()
            ->where('space_owner_id', $user->id)
            ->pluck('name', 'id');

        $recentDeployments = ApplicationDeploymentQueue::query()
            ->whereIn('application_id', $applicationNames->keys()->map(fn ($id) => (string) $id)->all())
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn (ApplicationDeploymentQueue $deployment) => [
                'uuid' => $deployment->deployment_uuid,
                'application_id' => $deployment->application_id,
                'application_name' => $deployment->application_name ?: ($applicationNames[$deployment->application_id] ?? null),
                'status' => $deployment->status,
                'commit' => $deployment->commit,
                'commit_message' => $deployment->commit_message,
                'created_at' => $deployment->created_at?->toIso8601String(),
                'finished_at' => $deployment->finished_at?->toIso8601String(),
            ])
            ->values();

        return [
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'bio' => $user->space_bio,
                'is_root' => $user->id === 0,
                'is_admin' => $user->canAccessSystemResources(),
                'created_at' => $user->created_at?->toIso8601String(),
            ],
            'team' => $team ? [
                'id' => $team->id,
                'name' => $team->name,
                'uuid' => $team->uuid,
                'role' => $user->roleInTeam($team->id),
            ] : null,
            'plan' => SpacePlans::forUser($user),
            'github' => [
                'connected' => filled($user->space_github_token),
                'username' => $user->space_github_username,
                'oauth_available' => filled(config('space.github.client_id')) && filled(config('space.github.client_secret')),
            ],
            'xp' => $xp,
            'level' => $level,
            'xp_in_level' => $xpInLevel,
            'xp_for_next_level' => self::XP_PER_LEVEL,
            'level_progress' => (int) round(($xpInLevel / self::XP_PER_LEVEL) * 100),
            'streak' => (int) ($user->space_streak ?? 0),
            'last_active_date' => $user->space_last_active_date ? Carbon::parse($user->space_last_active_date)->toDateString() : null,
            'stats' => $stats,
            'activity' => self::activity($user),
            'recent_deployments' => $recentDeployments,
        ];
    }
}
