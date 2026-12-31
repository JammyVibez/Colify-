<?php

namespace App\Http\Controllers\Api;

use App\Actions\Application\GetRollbackImages;
use App\Http\Controllers\Controller;
use App\Jobs\DeleteProjectJob;
use App\Jobs\DockerCleanupJob;
use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\ApplicationPreview;
use App\Models\GiteaApp;
use App\Models\GithubApp;
use App\Models\GitlabApp;
use App\Models\Project;
use App\Models\Server;
use App\Models\SpaceAlertEvent;
use App\Models\SpaceAlertRule;
use App\Models\Team;
use App\Models\User;
use App\Support\SpaceCosts;
use App\Support\SpaceDeployer;
use App\Support\SpacePlans;
use App\Support\SpaceProfile;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Password;

/**
 * Billing plans and platform admin endpoints for the Space frontend.
 */
class SpaceController extends Controller
{
    public function plan(Request $request): JsonResponse
    {
        return response()->json($this->planPayload($request->user()));
    }

    public function updatePlan(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'plan' => ['required', 'string', Rule::in(SpacePlans::keys())],
        ]);

        $user = $request->user();
        $user->forceFill(['space_plan' => $data['plan']])->save();

        return response()->json($this->planPayload($user->fresh()));
    }

    public function profile(Request $request): JsonResponse
    {
        $user = $request->user();
        SpaceProfile::touch($user);

        return response()->json(SpaceProfile::payload($user));
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', Rule::unique('users', 'email')->ignore($user->id)],
            'bio' => ['nullable', 'string', 'max:500'],
        ]);

        $user->forceFill([
            'name' => $data['name'],
            'email' => strtolower($data['email']),
            'space_bio' => $data['bio'] ?? null,
        ])->save();

        return response()->json(SpaceProfile::payload($user));
    }

    public function updatePassword(Request $request): JsonResponse
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'confirmed', Password::defaults()],
        ]);

        $user = $request->user();
        if (! Hash::check($data['current_password'], $user->password)) {
            return response()->json([
                'message' => 'The current password is not correct.',
                'errors' => ['current_password' => ['The current password is not correct.']],
            ], 422);
        }

        $user->forceFill(['password' => Hash::make($data['password'])])->save();

        return response()->json(['message' => 'Password updated.']);
    }

    public function assistant(Request $request): JsonResponse
    {
        $data = $request->validate([
            'prompt' => ['required', 'string', 'max:2000'],
        ]);

        $user = $request->user();
        $plan = SpacePlans::forUser($user);
        if (! in_array($plan, ['pro', 'enterprise'], true)) {
            return response()->json([
                'message' => 'The Space AI assistant is a Pro feature. Ask the Space team to move you to Pro.',
                'code' => 'assistant_pro_only',
            ], 403);
        }

        $prompt = trim($data['prompt']);
        $lower = strtolower($prompt);
        $teamId = (int) (getTeamIdFromToken() ?? $user->actingTeamId() ?? 0);

        if (preg_match('~github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)~i', $prompt, $m)
            || preg_match('~\b(?:deploy|ship|launch)\s+([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)~i', $prompt, $m)) {
            $owner = $m[1];
            $repo = preg_replace('/\.git$/i', '', $m[2]);
            $branch = 'main';
            if (preg_match('/\bbranch\s+([A-Za-z0-9_.\/-]+)/i', $prompt, $bm)) {
                $branch = $bm[1];
            }
            $buildPack = 'railpack';
            if (str_contains($lower, 'dockerfile')) {
                $buildPack = 'dockerfile';
            } elseif (str_contains($lower, 'docker compose') || str_contains($lower, 'docker-compose')) {
                $buildPack = 'dockercompose';
            } elseif (str_contains($lower, 'static')) {
                $buildPack = 'static';
            }
            $name = strtolower(preg_replace('/[^A-Za-z0-9-]+/', '-', $repo));
            $name = trim($name, '-') ?: 'app';

            if ($limit = SpacePlans::enforce($user, 'applications')) {
                return response()->json(['reply' => $limit->getData(true)['message'] ?? 'Your plan application limit is reached.', 'action' => 'limit'], 200);
            }

            $project = Project::query()
                ->where('team_id', $teamId)
                ->where('space_owner_id', $user->id)
                ->whereRaw('LOWER(name) = ?', [strtolower($repo)])
                ->first();
            if (! $project) {
                $existing = Project::query()->where('team_id', $teamId)->where('space_owner_id', $user->id)->orderBy('id')->first();
                if ($existing && SpacePlans::enforce($user, 'projects')) {
                    $project = $existing;
                } elseif (! $existing && ($limit = SpacePlans::enforce($user, 'projects'))) {
                    return response()->json(['reply' => $limit->getData(true)['message'] ?? 'Your plan project limit is reached.', 'action' => 'limit'], 200);
                } else {
                    $project = Project::query()->create([
                        'name' => $repo,
                        'description' => 'Created by Space AI assistant',
                        'team_id' => $teamId,
                    ]);
                }
            }

            try {
                $result = SpaceDeployer::createApplication(
                    user: $user,
                    project: $project,
                    owner: $owner,
                    repo: $repo,
                    branch: $branch,
                    buildPack: $buildPack,
                    name: $name,
                    token: $user->space_github_token,
                );
            } catch (\Throwable $e) {
                return response()->json([
                    'reply' => 'I could not create the app: '.$e->getMessage(),
                    'action' => 'error',
                ], 200);
            }

            $application = $result['application'];
            $deploymentUuid = new_public_id();
            queue_application_deployment(
                application: $application,
                deployment_uuid: $deploymentUuid,
                no_questions_asked: true,
                is_api: true,
            );

            return response()->json([
                'reply' => 'I created '.$application->name.' from '.$result['full_name'].' and queued the first deploy. You can watch it on the application page.',
                'action' => 'deploy',
                'data' => [
                    'application_uuid' => $application->uuid,
                    'application_name' => $application->name,
                    'deployment_uuid' => $deploymentUuid,
                    'private' => $result['private'],
                ],
            ]);
        }

        if (preg_match('/\b(?:deploy|redeploy|ship)\s+(.+)$/i', $prompt, $m) && ! str_contains($m[1], '/')) {
            $appName = trim($m[1], " \t\n\r\0\x0B'\"");
            $application = Application::ownedByCurrentTeamAPI($teamId)
                ->whereRaw('LOWER(name) = ?', [strtolower($appName)])
                ->first();
            if (! $application) {
                return response()->json([
                    'reply' => 'I could not find an app named "'.$appName.'" in your workspace.',
                    'action' => 'not_found',
                ], 200);
            }
            $this->authorize('deploy', $application);
            $deploymentUuid = new_public_id();
            queue_application_deployment(
                application: $application,
                deployment_uuid: $deploymentUuid,
                no_questions_asked: true,
                is_api: true,
            );

            return response()->json([
                'reply' => 'I queued a new deploy for '.$application->name.'.',
                'action' => 'deploy',
                'data' => [
                    'application_uuid' => $application->uuid,
                    'application_name' => $application->name,
                    'deployment_uuid' => $deploymentUuid,
                ],
            ]);
        }

        if ((str_contains($lower, 'why') || str_contains($lower, 'diagnose') || str_contains($lower, 'fail'))
            && (str_contains($lower, 'deploy') || str_contains($lower, 'build') || str_contains($lower, 'release'))) {
            $deployment = ApplicationDeploymentQueue::ownedByTeam($teamId)
                ->where('status', 'failed')
                ->latest('id')
                ->first();

            if (! $deployment) {
                return response()->json([
                    'reply' => 'I could not find a failed deployment in this workspace. Every recent deployment looks healthy.',
                    'action' => 'diagnose',
                    'data' => ['deployment' => null],
                ]);
            }

            $lines = collect(explode("\n", (string) $deployment->logs))
                ->map(fn (string $line): string => trim($line))
                ->filter()
                ->take(-30)
                ->implode("\n");

            return response()->json([
                'reply' => "The latest failed deploy is {$deployment->application_name} ({$deployment->commit}). The last lines of the build log are below. I can roll it back or open the application if you want.",
                'action' => 'diagnose',
                'data' => [
                    'application_uuid' => $deployment->application?->uuid,
                    'application_name' => $deployment->application_name,
                    'deployment_uuid' => $deployment->deployment_uuid,
                    'logs' => $lines,
                ],
            ]);
        }

        if (str_contains($lower, 'rollback') || str_contains($lower, 'roll back') || str_contains($lower, 'revert')
            || str_contains($lower, 'recover') || str_contains($lower, 'restore') || str_contains($lower, 'bring back')) {
            $application = null;
            if (preg_match('/\b(?:rollback|roll back|revert|recover|restore)\s+(.+)$/i', $prompt, $m)) {
                $name = trim($m[1], " \t\n\r\0\x0B'\"");
                $application = Application::ownedByCurrentTeamAPI($teamId)
                    ->whereRaw('LOWER(name) = ?', [strtolower($name)])
                    ->first();
            }
            if (! $application) {
                $failed = ApplicationDeploymentQueue::ownedByTeam($teamId)->where('status', 'failed')->latest('id')->first();
                $application = $failed?->application;
            }
            if (! $application) {
                return response()->json([
                    'reply' => 'Tell me which app to roll back, for example: rollback my-app.',
                    'action' => 'rollback',
                ]);
            }

            $this->authorize('deploy', $application);
            $images = collect(GetRollbackImages::run($application)['images'] ?? [])
                ->reject(fn (array $image): bool => (bool) ($image['is_current'] ?? false))
                ->values();
            $tag = $images->first()['tag'] ?? null;
            if (! $tag) {
                $tag = $application->deployment_queue()
                    ->where('status', 'finished')
                    ->where('pull_request_id', 0)
                    ->where('rollback', false)
                    ->whereNotNull('commit')
                    ->latest('id')
                    ->value('commit');
            }
            if (! $tag) {
                return response()->json([
                    'reply' => 'There is no earlier release to roll back to yet. Deploy a newer version first.',
                    'action' => 'rollback',
                    'data' => ['application_uuid' => $application->uuid, 'application_name' => $application->name],
                ]);
            }

            $deploymentUuid = new_public_id();
            $result = queue_application_deployment(
                application: $application,
                deployment_uuid: $deploymentUuid,
                commit: $tag,
                rollback: true,
                is_api: true,
            );
            if (($result['status'] ?? null) === 'queue_full') {
                return response()->json(['reply' => $result['message'] ?? 'The deployment queue is full.', 'action' => 'rollback']);
            }

            return response()->json([
                'reply' => "I queued a rollback of {$application->name} to {$tag}.",
                'action' => 'rollback',
                'data' => [
                    'application_uuid' => $application->uuid,
                    'application_name' => $application->name,
                    'deployment_uuid' => $deploymentUuid,
                    'commit' => $tag,
                ],
            ]);
        }

        if (preg_match('/\bscale\s+([A-Za-z0-9_.-]+)\s+to\s+(\d+)/i', $prompt, $scaleMatch)) {
            $application = Application::ownedByCurrentTeamAPI($teamId)
                ->whereRaw('LOWER(name) = ?', [strtolower($scaleMatch[1])])
                ->first();
            if (! $application) {
                return response()->json([
                    'reply' => 'I could not find an app named "'.$scaleMatch[1].'" in your workspace.',
                    'action' => 'not_found',
                ], 200);
            }
            $replicas = (int) $scaleMatch[2];
            if ($replicas < 1 || $replicas > 20) {
                return response()->json(['reply' => 'Choose between 1 and 20 replicas.', 'action' => 'scale']);
            }
            $this->authorize('update', $application);
            $application->update(['swarm_replicas' => $replicas]);

            return response()->json([
                'reply' => "I set {$application->name} to {$replicas} replica(s). The next deploy applies it.",
                'action' => 'scale',
                'data' => ['application_uuid' => $application->uuid, 'application_name' => $application->name, 'replicas' => $replicas],
            ]);
        }

        if (preg_match('/\bpreview\s+([A-Za-z0-9_.-]+)(?:\s+#?(\d+))?/i', $prompt, $previewMatch) && isset($previewMatch[2])) {
            $application = Application::ownedByCurrentTeamAPI($teamId)
                ->whereRaw('LOWER(name) = ?', [strtolower($previewMatch[1])])
                ->first();
            if (! $application) {
                return response()->json([
                    'reply' => 'I could not find an app named "'.$previewMatch[1].'" in your workspace.',
                    'action' => 'not_found',
                ], 200);
            }
            $this->authorize('deploy', $application);
            $pullRequestId = (int) $previewMatch[2];
            $preview = $application->previews()->where('pull_request_id', $pullRequestId)->first();
            if (! $preview) {
                $preview = ApplicationPreview::create([
                    'application_id' => $application->id,
                    'pull_request_id' => $pullRequestId,
                    'pull_request_html_url' => '',
                    'git_type' => $this->spaceGitType($application),
                ]);
                $application->build_pack === 'dockercompose'
                    ? $preview->generate_preview_fqdn_compose()
                    : $preview->generate_preview_fqdn();
            }

            $deploymentUuid = new_public_id();
            queue_application_deployment(
                application: $application,
                deployment_uuid: $deploymentUuid,
                pull_request_id: $pullRequestId,
                no_questions_asked: true,
                is_api: true,
                git_type: $preview->git_type,
            );

            return response()->json([
                'reply' => "I opened preview #{$pullRequestId} for {$application->name} and queued its deploy.",
                'action' => 'preview',
                'data' => [
                    'application_uuid' => $application->uuid,
                    'application_name' => $application->name,
                    'pull_request_id' => $pullRequestId,
                    'deployment_uuid' => $deploymentUuid,
                ],
            ]);
        }

        if (str_contains($lower, 'alert')) {
            $rules = SpaceAlertRule::query()->where('team_id', $teamId)->get();
            $events = SpaceAlertEvent::query()->where('team_id', $teamId)->whereNull('acknowledged_at')->latest()->limit(5)->get();
            $lines = $events->map(fn (SpaceAlertEvent $event): string => '- '.$event->severity.': '.$event->title)->implode("\n");

            return response()->json([
                'reply' => $rules->count().' alert rule(s), '.$events->count().' open alert(s).'.($lines !== '' ? "\n".$lines : ''),
                'action' => 'alerts',
                'data' => [
                    'rules' => $rules->map(fn (SpaceAlertRule $rule): array => ['uuid' => $rule->uuid, 'name' => $rule->name, 'type' => $rule->type, 'enabled' => $rule->enabled])->values(),
                    'events' => $events->map(fn (SpaceAlertEvent $event): array => ['uuid' => $event->uuid, 'severity' => $event->severity, 'title' => $event->title])->values(),
                ],
            ]);
        }

        if (str_contains($lower, 'cost') || str_contains($lower, 'bill') || str_contains($lower, 'spend') || str_contains($lower, 'budget')) {
            $cost = SpaceCosts::estimate($user, $teamId);
            $lines = collect($cost['line_items'])
                ->map(fn (array $item): string => '- '.$item['label'].': $'.number_format($item['total_cents'] / 100, 2))
                ->implode("\n");

            return response()->json([
                'reply' => 'This workspace is estimated at $'.number_format($cost['subtotal_cents'] / 100, 2).' this month, with a forecast of $'.number_format($cost['forecast_cents'] / 100, 2).".\n".$lines,
                'action' => 'cost',
                'data' => $cost,
            ]);
        }

        if (str_contains($lower, 'platform') && str_contains($lower, 'status')) {
            $status = app(PlatformStatusController::class)->show()->getData(true);

            return response()->json([
                'reply' => 'The platform is '.($status['status'] ?? 'unknown').'. Components: '.collect($status['components'] ?? [])->map(fn (array $component): string => $component['name'].' '.$component['status'])->implode(', '),
                'action' => 'status',
                'data' => $status,
            ]);
        }

        if (str_contains($lower, 'log') && (str_contains($lower, 'show') || str_contains($lower, 'tail') || str_contains($lower, 'recent'))) {
            $deployment = ApplicationDeploymentQueue::ownedByTeam($teamId)->latest('id')->first();
            if (! $deployment) {
                return response()->json(['reply' => 'There are no deployments to read logs from yet.', 'action' => 'logs']);
            }
            $lines = collect(explode("\n", (string) $deployment->logs))->filter()->take(-40)->implode("\n");

            return response()->json([
                'reply' => "Recent deployment logs for {$deployment->application_name}:\n".$lines,
                'action' => 'logs',
                'data' => [
                    'application_uuid' => $deployment->application?->uuid,
                    'application_name' => $deployment->application_name,
                    'deployment_uuid' => $deployment->deployment_uuid,
                    'logs' => $lines,
                ],
            ]);
        }

        if (str_contains($lower, 'app') || str_contains($lower, 'status') || str_contains($lower, 'list') || str_contains($lower, 'show')) {
            $applications = Application::ownedByCurrentTeamAPI($teamId)->get();
            if ($applications->isEmpty()) {
                return response()->json([
                    'reply' => 'You have no applications yet. Give me a GitHub repository and I will deploy it.',
                    'action' => 'list',
                    'data' => ['applications' => []],
                ]);
            }
            $lines = $applications->map(fn (Application $app) => $app->name.' — '.($app->status ?: 'queued'))->implode("\n");

            return response()->json([
                'reply' => "Your applications:\n".$lines,
                'action' => 'list',
                'data' => [
                    'applications' => $applications->map(fn (Application $app) => [
                        'uuid' => $app->uuid,
                        'name' => $app->name,
                        'status' => $app->status,
                    ])->values(),
                ],
            ]);
        }

        return response()->json([
            'reply' => 'I can deploy a GitHub repository, redeploy, roll back, recover, scale, open a preview, read logs, check cost, and list alerts. Try: deploy github.com/owner/repo, recover my-app, scale my-app to 3, preview my-app 42, or show alerts.',
            'action' => 'help',
        ]);
    }

    public function adminOverview(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $applicationsByOwner = DB::table('applications')
            ->selectRaw('space_owner_id, count(*) as total')
            ->whereNotNull('space_owner_id')
            ->groupBy('space_owner_id')
            ->pluck('total', 'space_owner_id');

        $projectsByOwner = DB::table('projects')
            ->selectRaw('space_owner_id, count(*) as total')
            ->whereNotNull('space_owner_id')
            ->groupBy('space_owner_id')
            ->pluck('total', 'space_owner_id');

        $users = User::query()
            ->orderByDesc('created_at')
            ->get()
            ->map(fn (User $user) => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'plan' => SpacePlans::forUser($user),
                'suspended' => filled($user->space_suspended_at),
                'suspended_at' => $user->space_suspended_at?->toIso8601String(),
                'is_admin' => $user->canAccessSystemResources(),
                'applications' => (int) ($applicationsByOwner[$user->id] ?? 0),
                'projects' => (int) ($projectsByOwner[$user->id] ?? 0),
                'created_at' => $user->created_at?->toIso8601String(),
            ])
            ->values();

        $ownerEmails = User::query()->pluck('email', 'id');

        $applications = Application::query()
            ->with('environment.project')
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn (Application $application) => [
                'uuid' => $application->uuid,
                'name' => $application->name,
                'status' => $application->status,
                'fqdn' => $application->fqdn,
                'project' => $application->environment?->project?->name,
                'owner' => $ownerEmails[$application->space_owner_id] ?? null,
                'space_owner_id' => $application->space_owner_id,
                'created_at' => $application->created_at?->toIso8601String(),
            ])
            ->values();

        $projects = Project::query()
            ->withCount('applications')
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn (Project $project) => [
                'uuid' => $project->uuid,
                'name' => $project->name,
                'owner' => $ownerEmails[$project->space_owner_id] ?? null,
                'applications' => (int) $project->applications_count,
                'created_at' => $project->created_at?->toIso8601String(),
            ])
            ->values();

        $applicationNames = Application::query()->pluck('name', 'id');

        $deployments = ApplicationDeploymentQueue::query()
            ->orderByDesc('created_at')
            ->limit(25)
            ->get()
            ->map(fn (ApplicationDeploymentQueue $deployment) => [
                'uuid' => $deployment->uuid,
                'application_id' => $deployment->application_id,
                'application_name' => $deployment->application_name ?: ($applicationNames[$deployment->application_id] ?? null),
                'status' => $deployment->status,
                'commit' => $deployment->commit,
                'created_at' => $deployment->created_at?->toIso8601String(),
                'finished_at' => $deployment->finished_at?->toIso8601String(),
            ])
            ->values();

        return response()->json([
            'totals' => [
                'users' => User::query()->count(),
                'suspended' => User::query()->whereNotNull('space_suspended_at')->count(),
                'applications' => Application::query()->count(),
                'projects' => Project::query()->count(),
                'teams' => Team::query()->count(),
                'deployments' => ApplicationDeploymentQueue::query()->count(),
                'failed_deployments' => ApplicationDeploymentQueue::query()->where('status', 'failed')->count(),
            ],
            'users' => $users,
            'applications' => $applications,
            'projects' => $projects,
            'deployments' => $deployments,
        ]);
    }

    public function adminUpdateUser(Request $request, int $id): JsonResponse
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'plan' => ['sometimes', 'nullable', 'string', Rule::in(SpacePlans::keys())],
            'suspended' => ['sometimes', 'boolean'],
        ]);

        $target = User::query()->findOrFail($id);
        if ($target->id === 0) {
            return response()->json(['message' => 'The platform owner account cannot be changed here.'], 422);
        }

        if (array_key_exists('plan', $data) && $data['plan'] !== null) {
            $target->space_plan = $data['plan'];
        }
        if (array_key_exists('suspended', $data)) {
            $target->space_suspended_at = $data['suspended'] ? now() : null;
        }
        $target->save();

        return response()->json([
            'id' => $target->id,
            'plan' => SpacePlans::forUser($target),
            'suspended' => filled($target->space_suspended_at),
        ]);
    }

    public function adminDeleteProject(Request $request, string $uuid): JsonResponse
    {
        $this->authorizeAdmin($request);

        $project = Project::query()->where('uuid', $uuid)->first();
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        DeleteProjectJob::dispatch($project->id, $request->boolean('delete_backups', true));

        auditLog('api.admin.project_delete_queued', [
            'admin_id' => $request->user()->id,
            'project_uuid' => $project->uuid,
            'project_name' => $project->name,
            'team_id' => $project->team_id,
        ]);

        return response()->json([
            'message' => 'Project deletion queued. Space is removing its containers, images, volumes, networks, and backups.',
        ], 202);
    }

    public function adminMaintenance(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $server = Server::query()->find(0);
        $diskUsage = null;
        if ($server) {
            try {
                $diskUsage = $server->getDiskUsage();
            } catch (\Throwable) {
                $diskUsage = null;
            }
        }

        return response()->json([
            'server' => $server ? [
                'uuid' => $server->uuid,
                'name' => 'Space Cloud',
                'disk_usage' => $diskUsage,
            ] : null,
            'storage' => [
                'cache_bytes' => $this->directorySize(storage_path('framework/cache')),
                'view_bytes' => $this->directorySize(storage_path('framework/views')),
                'log_bytes' => $this->directorySize(storage_path('logs')),
            ],
            'generated_at' => now()->toIso8601String(),
        ]);
    }

    public function adminClearCache(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $before = $this->directorySize(storage_path('framework/cache'))
            + $this->directorySize(storage_path('framework/views'));
        Artisan::call('optimize:clear');
        $after = $this->directorySize(storage_path('framework/cache'))
            + $this->directorySize(storage_path('framework/views'));

        return response()->json([
            'message' => 'Application cache, config cache, routes, and compiled views cleared.',
            'freed_bytes' => max(0, $before - $after),
            'output' => trim(Artisan::output()),
        ]);
    }

    public function adminClearLogs(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $olderThanDays = max(0, (int) $request->input('older_than_days', 0));
        $cutoff = $olderThanDays > 0 ? now()->subDays($olderThanDays)->getTimestamp() : null;
        $deleted = 0;
        $freed = 0;

        foreach (File::glob(storage_path('logs/*.log')) as $path) {
            if ($cutoff !== null && File::lastModified($path) >= $cutoff) {
                continue;
            }
            $freed += File::size($path);
            File::delete($path);
            $deleted++;
        }

        return response()->json([
            'message' => $deleted === 1 ? 'Deleted 1 log file.' : "Deleted {$deleted} log files.",
            'deleted_files' => $deleted,
            'freed_bytes' => $freed,
        ]);
    }

    public function adminDockerCleanup(Request $request): JsonResponse
    {
        $this->authorizeAdmin($request);

        $data = $request->validate([
            'delete_unused_volumes' => ['sometimes', 'boolean'],
            'delete_unused_networks' => ['sometimes', 'boolean'],
        ]);

        $server = Server::query()->find(0);
        if (! $server) {
            return response()->json(['message' => 'The platform server is not available.'], 422);
        }

        $volumes = (bool) ($data['delete_unused_volumes'] ?? false);
        $networks = (bool) ($data['delete_unused_networks'] ?? true);
        DockerCleanupJob::dispatch($server, true, $volumes, $networks);

        auditLog('api.admin.docker_cleanup_queued', [
            'admin_id' => $request->user()->id,
            'delete_unused_volumes' => $volumes,
            'delete_unused_networks' => $networks,
        ]);

        return response()->json([
            'message' => $volumes
                ? 'Docker cleanup queued. It removes stopped containers, unused images, build cache, networks, and unused volumes.'
                : 'Docker cleanup queued. It removes stopped containers, unused images, build cache, and networks.',
        ], 202);
    }

    private function directorySize(string $path): int
    {
        if (! is_dir($path)) {
            return 0;
        }

        $bytes = 0;
        foreach (File::allFiles($path) as $file) {
            $bytes += $file->getSize();
        }

        return $bytes;
    }

    private function authorizeAdmin(Request $request): void
    {
        if (! $request->user()?->canAccessSystemResources()) {
            abort(403, 'Only the platform admin can use this endpoint.');
        }
    }

    /**
     * @return array<string, mixed>
     */
    private function planPayload(User $user): array
    {
        $plan = SpacePlans::forUser($user);

        return [
            'plan' => $plan,
            'is_admin' => $user->canAccessSystemResources(),
            'limits' => SpacePlans::limits($plan),
            'usage' => SpacePlans::usage($user),
            'plans' => collect(SpacePlans::PLANS)
                ->map(fn (array $definition, string $key) => [
                    'id' => $key,
                    ...$definition,
                ])
                ->values(),
        ];
    }

    private function spaceGitType(Application $application): ?string
    {
        return match ($application->source?->getMorphClass()) {
            GithubApp::class => 'github',
            GitlabApp::class => 'gitlab',
            GiteaApp::class => 'gitea',
            default => null,
        };
    }
}
