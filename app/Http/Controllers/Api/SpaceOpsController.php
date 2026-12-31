<?php

namespace App\Http\Controllers\Api;

use App\Actions\Application\GetRollbackImages;
use App\Http\Controllers\Controller;
use App\Models\Application;
use App\Models\ApplicationDeploymentQueue;
use App\Models\ApplicationPreview;
use App\Models\EnvironmentVariable;
use App\Models\GithubApp;
use App\Models\Project;
use App\Models\Server;
use App\Models\Service;
use App\Models\SpaceAlertEvent;
use App\Models\SpaceAlertRule;
use App\Models\SpaceBudget;
use App\Models\SpaceMigrationRun;
use App\Models\StandaloneClickhouse;
use App\Models\StandaloneDragonfly;
use App\Models\StandaloneKeydb;
use App\Models\StandaloneMariadb;
use App\Models\StandaloneMongodb;
use App\Models\StandaloneMysql;
use App\Models\StandalonePostgresql;
use App\Models\StandaloneRedis;
use App\Models\StandaloneSqlite;
use App\Models\User;
use App\Support\SpaceCosts;
use App\Support\SpaceDeployer;
use App\Support\SpaceDeploymentProgress;
use App\Support\SpaceGithub;
use App\Support\SpacePlans;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\StreamedResponse;

class SpaceOpsController extends Controller
{
    public function cost(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        return response()->json(SpaceCosts::estimate($request->user(), $teamId));
    }

    public function updateBudget(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }
        if (! $request->user()->isAdminOfTeam($teamId)) {
            return response()->json(['message' => 'Only a team admin can change the budget.'], 403);
        }

        $data = $request->validate([
            'monthly_budget_cents' => ['required', 'integer', 'min:0', 'max:100000000'],
            'spend_cap_cents' => ['nullable', 'integer', 'min:0', 'max:100000000'],
            'alert_percent' => ['nullable', 'integer', 'min:1', 'max:100'],
        ]);

        SpaceBudget::query()->updateOrCreate(
            ['team_id' => $teamId],
            [
                'monthly_budget_cents' => $data['monthly_budget_cents'],
                'spend_cap_cents' => $data['spend_cap_cents'] ?? null,
                'alert_percent' => $data['alert_percent'] ?? 80,
            ],
        );

        return response()->json(SpaceCosts::estimate($request->user(), $teamId));
    }

    public function alerts(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        return response()->json([
            'rules' => SpaceAlertRule::query()->where('team_id', $teamId)->latest()->get(),
            'events' => SpaceAlertEvent::query()->where('team_id', $teamId)->latest()->limit(30)->get(),
            'channels' => ['email', 'webhook'],
        ]);
    }

    public function storeAlert(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }
        if (! $request->user()->isAdminOfTeam($teamId)) {
            return response()->json(['message' => 'Only a team admin can create alert rules.'], 403);
        }

        $validator = Validator::make($request->all(), $this->alertRules());
        if ($validator->fails()) {
            return response()->json(['message' => 'Validation failed.', 'errors' => $validator->errors()], 422);
        }

        $rule = SpaceAlertRule::query()->create([
            'team_id' => $teamId,
            ...$this->alertPayload($request),
        ]);

        return response()->json($rule, 201);
    }

    public function updateAlert(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }
        if (! $request->user()->isAdminOfTeam($teamId)) {
            return response()->json(['message' => 'Only a team admin can change alert rules.'], 403);
        }

        $rule = SpaceAlertRule::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $rule) {
            return response()->json(['message' => 'Alert rule not found.'], 404);
        }

        $validator = Validator::make($request->all(), $this->alertRules(partial: true));
        if ($validator->fails()) {
            return response()->json(['message' => 'Validation failed.', 'errors' => $validator->errors()], 422);
        }

        $rule->update($this->alertPayload($request, $rule));

        return response()->json($rule->fresh());
    }

    public function destroyAlert(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }
        if (! $request->user()->isAdminOfTeam($teamId)) {
            return response()->json(['message' => 'Only a team admin can delete alert rules.'], 403);
        }

        $rule = SpaceAlertRule::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $rule) {
            return response()->json(['message' => 'Alert rule not found.'], 404);
        }
        $rule->delete();

        return response()->json(['message' => 'Alert rule deleted.']);
    }

    public function testAlert(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }
        if (! $request->user()->isAdminOfTeam($teamId)) {
            return response()->json(['message' => 'Only a team admin can test alert rules.'], 403);
        }

        $rule = SpaceAlertRule::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $rule) {
            return response()->json(['message' => 'Alert rule not found.'], 404);
        }

        $event = $this->recordEvent($rule, 'Test alert for '.$rule->name, 'This is a test notification from Space.', ['test' => true]);
        $this->deliver($rule, $event);

        return response()->json(['message' => 'Test alert recorded.', 'event' => $event]);
    }

    public function acknowledgeEvent(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $event = SpaceAlertEvent::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $event) {
            return response()->json(['message' => 'Alert event not found.'], 404);
        }
        $event->update(['acknowledged_at' => now()]);

        return response()->json($event->fresh());
    }

    public function scaleApplication(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('update', $application);

        $data = $request->validate([
            'replicas' => ['required', 'integer', 'min:1', 'max:20'],
        ]);
        $application->update(['swarm_replicas' => $data['replicas']]);

        return response()->json([
            'message' => 'Replica count saved. The next deploy applies it.',
            'application' => ['uuid' => $application->uuid, 'replicas' => $application->swarm_replicas],
        ]);
    }

    public function recoverApplication(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('deploy', $application);

        try {
            $tag = collect(GetRollbackImages::run($application)['images'] ?? [])
                ->reject(fn (array $image): bool => (bool) ($image['is_current'] ?? false))
                ->first()['tag'] ?? null;
        } catch (\Throwable) {
            $tag = null;
        }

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
                'message' => 'There is no earlier release to recover yet. Deploy a newer version first.',
            ], 422);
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
            return response()->json(['message' => $result['message'] ?? 'The deployment queue is full.'], 409);
        }

        return response()->json([
            'message' => 'Recovery queued.',
            'application_uuid' => $application->uuid,
            'deployment_uuid' => $deploymentUuid,
            'commit' => $tag,
        ], 201);
    }

    public function autoDeployStatus(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('view', $application);

        return response()->json($this->autoDeployPayload($request->user()->fresh() ?? $request->user(), $application));
    }

    public function updateAutoDeploy(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('update', $application);

        $data = $request->validate([
            'enabled' => ['required', 'boolean'],
        ]);
        $enabled = (bool) $data['enabled'];
        $user = $request->user()->fresh() ?? $request->user();
        $repository = $this->githubRepository($application);
        $usesGithubApp = $this->usesGithubAppSource($application);

        if ($enabled) {
            if (! $repository) {
                return response()->json([
                    'message' => 'Automatic deploy is available for GitHub repositories. Connect this application to a GitHub repository first.',
                ], 422);
            }
            if (! $usesGithubApp && blank($user->space_github_token)) {
                return response()->json([
                    'message' => 'Connect GitHub in Settings so Space can create the push webhook for this repository.',
                ], 422);
            }

            if (filled($user->space_github_token)) {
                try {
                    $this->ensureGithubWebhook($user, $application, $repository);
                } catch (\Throwable $e) {
                    if (! $usesGithubApp) {
                        return response()->json([
                            'message' => userErrorMessage($e),
                        ], 422);
                    }
                }
            }
        } elseif ($repository && filled($user->space_github_token)) {
            try {
                $this->deleteGithubWebhook($user, $repository);
            } catch (\Throwable) {
                // The local switch still turns off; the stale hook becomes a no-op.
            }
        }

        $application->settings->is_auto_deploy_enabled = $enabled;
        $application->settings->save();

        return response()->json($this->autoDeployPayload($user, $application->fresh()));
    }

    public function importEnvironment(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('update', $application);

        $data = $request->validate([
            'env' => ['required', 'string', 'max:100000'],
        ]);

        $imported = $this->importEnvironmentVariables($application, $data['env']);

        return response()->json([
            'message' => "Imported {$imported} environment variable(s).",
            'imported' => $imported,
        ]);
    }

    public function previewData(Request $request, string $uuid, int $pullRequestId): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            return response()->json(['message' => 'Application not found.'], 404);
        }
        $this->authorize('update', $application);
        $this->authorize('deploy', $application);

        $preview = $application->previews()->where('pull_request_id', $pullRequestId)->first();
        if (! $preview) {
            return response()->json(['message' => 'Preview not found.'], 404);
        }

        $data = $request->validate([
            'database_uuid' => ['required', 'string', 'max:255'],
            'env_key' => ['nullable', 'string', 'regex:/^[A-Za-z_][A-Za-z0-9_]*$/'],
            'clone_data' => ['nullable', 'boolean'],
            'redeploy' => ['nullable', 'boolean'],
        ]);

        $database = queryDatabaseByUuidWithinTeam($data['database_uuid'], $teamId);
        if (! $database) {
            return response()->json(['message' => 'Database not found.'], 404);
        }
        $this->authorize('view', $database);

        $destination = $database->destination;
        if (! $destination) {
            return response()->json(['message' => 'This database has no destination to clone to.'], 422);
        }

        $request->route()->setParameter('uuid', $database->uuid);
        $request->replace([
            'destination_uuid' => $destination->uuid,
            'name' => $database->name.'-pr-'.$pullRequestId.'-'.strtolower((string) str()->random(4)),
            'clone_volumes' => (bool) ($data['clone_data'] ?? true),
        ]);

        $response = app(DatabasesController::class)->clone_by_uuid($request);
        if ($response->getStatusCode() >= 300) {
            return $response;
        }

        $cloneUuid = $response->getData(true)['uuid'] ?? null;
        $clone = $cloneUuid ? queryDatabaseByUuidWithinTeam((string) $cloneUuid, $teamId) : null;
        $url = $clone?->internal_db_url;
        if (blank($url)) {
            return response()->json(['message' => 'The cloned database has no internal connection URL.'], 422);
        }

        $envKey = $data['env_key'] ?? 'DATABASE_URL';
        $application->environment_variables_preview()->updateOrCreate(
            ['key' => $envKey],
            [
                'value' => $url,
                'is_preview' => true,
                'is_literal' => true,
                'is_runtime' => true,
                'is_buildtime' => true,
            ],
        );

        $deploymentUuid = null;
        if ($data['redeploy'] ?? true) {
            $deploymentUuid = new_public_id();
            queue_application_deployment(
                application: $application,
                deployment_uuid: $deploymentUuid,
                pull_request_id: $pullRequestId,
                no_questions_asked: true,
                is_api: true,
                git_type: $preview->git_type,
            );
        }

        return response()->json([
            'message' => 'Preview database cloned and the preview redeploy is queued.',
            'preview' => ['pull_request_id' => $pullRequestId],
            'database_uuid' => $cloneUuid,
            'env_key' => $envKey,
            'deployment_uuid' => $deploymentUuid,
        ], 201);
    }

    public function logsStream(Request $request, string $uuid): StreamedResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            abort(401);
        }

        $application = Application::ownedByCurrentTeamAPI($teamId)->where('uuid', $uuid)->first();
        if (! $application) {
            abort(404);
        }
        $this->authorize('view', $application);

        $pullRequestId = null;
        if ($request->filled('pull_request_id')) {
            $pullRequestId = (int) $request->query('pull_request_id');
            $exists = ApplicationPreview::query()
                ->where('application_id', $application->id)
                ->where('pull_request_id', $pullRequestId)
                ->exists();
            if (! $exists) {
                abort(404);
            }
        }

        return response()->stream(function () use ($application, $pullRequestId): void {
            @set_time_limit(0);
            $last = null;
            for ($tick = 0; $tick < 120; $tick++) {
                if (connection_aborted()) {
                    break;
                }

                try {
                    $containers = getCurrentApplicationContainerStatus(
                        $application->destination->server,
                        $application,
                        $pullRequestId,
                    );
                    $container = $containers->firstWhere('State', 'running') ?? $containers->first();
                    if (! $container) {
                        $payload = json_encode(['error' => 'Application is not running.']);
                        echo "event: error\ndata: {$payload}\n\n";
                        @ob_flush();
                        flush();
                        break;
                    }

                    $logs = sanitizeLogsForExport(
                        getContainerLogs($application->destination->server, $container['ID'], 200, false),
                        EnvironmentVariable::logRedactionSecretsFor($application, includePreview: $pullRequestId !== null),
                    );
                } catch (\Throwable $e) {
                    $payload = json_encode(['error' => 'Could not read logs: '.$e->getMessage()]);
                    echo "event: error\ndata: {$payload}\n\n";
                    @ob_flush();
                    flush();
                    break;
                }

                if ($logs !== $last) {
                    $last = $logs;
                    $payload = json_encode(['logs' => $logs]);
                    echo "event: logs\ndata: {$payload}\n\n";
                } else {
                    echo "event: ping\ndata: {}\n\n";
                }

                @ob_flush();
                flush();
                sleep(2);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * The live progress of one deployment: queue position, elapsed time, current stage,
     * and the log tail. Without ?once=1 it stays open as server-sent events and ends
     * when the deployment reaches a final status.
     */
    public function deploymentProgress(Request $request, string $uuid): StreamedResponse|JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            abort(401);
        }

        $deployment = $this->deploymentForTeam($teamId, $uuid);
        if (! $deployment || ! $deployment->application) {
            abort(404);
        }
        $this->authorize('view', $deployment->application);

        if ($request->boolean('once')) {
            return response()->json(SpaceDeploymentProgress::payload($deployment));
        }

        return response()->stream(function () use ($teamId, $uuid): void {
            @set_time_limit(0);
            echo "retry: 2000\n\n";
            $last = null;
            $lastLogSignature = null;

            for ($tick = 0; $tick < 45; $tick++) {
                if (connection_aborted()) {
                    break;
                }

                $deployment = $this->deploymentForTeam($teamId, $uuid);
                if (! $deployment) {
                    echo "event: error\ndata: ".json_encode(['error' => 'Deployment not found.'])."\n\n";
                    @ob_flush();
                    flush();
                    break;
                }

                $payload = SpaceDeploymentProgress::payload($deployment);
                $logSignature = $payload['log_count'].'|'.$payload['latest_log'];
                if ($lastLogSignature !== null && $logSignature === $lastLogSignature) {
                    $payload['logs'] = null;
                }
                $lastLogSignature = $logSignature;
                $encoded = json_encode($payload, JSON_UNESCAPED_SLASHES);
                if ($encoded !== false && $encoded !== $last) {
                    echo "event: snapshot\n";
                    echo 'data: '.$encoded."\n\n";
                    $last = $encoded;
                } else {
                    echo "event: heartbeat\n";
                    echo 'data: '.json_encode(['at' => now()->toIso8601String()])."\n\n";
                }

                @ob_flush();
                flush();

                if ($payload['is_final']) {
                    break;
                }
                sleep(2);
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    public function branchDatabase(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $database = queryDatabaseByUuidWithinTeam($uuid, $teamId);
        if (! $database) {
            return response()->json(['message' => 'Database not found.'], 404);
        }
        $this->authorize('view', $database);

        $destination = $database->destination;
        if (! $destination) {
            return response()->json(['message' => 'This database has no destination to clone to.'], 422);
        }

        $request->merge([
            'destination_uuid' => $destination->uuid,
            'name' => $request->input('name') ?: $database->name.'-branch-'.strtolower((string) str()->random(4)),
            'clone_volumes' => true,
        ]);

        return app(DatabasesController::class)->clone_by_uuid($request);
    }

    public function migrationPlan(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $data = $request->validate([
            'provider' => ['required', 'string', 'in:vercel,render,railway,heroku,github'],
            'repo' => ['required', 'string', 'max:2048'],
            'branch' => ['nullable', 'string', 'max:255'],
        ]);

        $repo = $this->normalizeRepo($data['repo']);
        if ($repo === null) {
            return response()->json(['message' => 'Enter a repository as owner/repo or a GitHub URL.'], 422);
        }

        [$owner, $name] = explode('/', $repo, 2);
        $branch = $data['branch'] ?? 'main';
        $detected = null;
        $warnings = [];

        if (filled($request->user()->space_github_token)) {
            try {
                $detected = SpaceGithub::detectBuildSettings($request->user()->space_github_token, $repo, $branch);
            } catch (\Throwable $e) {
                $warnings[] = 'Could not inspect the repository: '.$e->getMessage();
            }
        } else {
            $warnings[] = 'Connect GitHub to detect the framework and build settings automatically.';
        }

        $detected ??= [
            'framework' => 'unknown',
            'framework_label' => 'Auto detect',
            'suggested_build_pack' => 'railpack',
            'suggested_port' => 3000,
            'suggested_install_command' => null,
            'suggested_build_command' => null,
            'suggested_start_command' => null,
            'suggested_root_directory' => null,
            'monorepo' => false,
            'has_android' => false,
        ];

        $provider = $data['provider'];
        $steps = match ($provider) {
            'vercel' => [
                'Copy the project environment variables from Vercel.',
                'Move custom domains after the first successful deploy.',
                'Delete the Vercel project once DNS points at Space.',
            ],
            'render' => [
                'Recreate background workers and cron jobs as Space services.',
                'Move environment variables and secret files.',
                'Point the custom domain at Space after the health check passes.',
            ],
            'railway' => [
                'Import the Compose file or choose the detected build pack.',
                'Recreate volumes and private networking.',
                'Copy variables, then cut over the domain.',
            ],
            'heroku' => [
                'Copy config vars and the Procfile start command.',
                'Move add-ons to managed databases and services.',
                'Update the DNS target after the first deploy.',
            ],
            default => [
                'Confirm the build settings and start command.',
                'Add environment variables and domains.',
                'Deploy and verify the health check.',
            ],
        };

        $plan = [
            'provider' => $provider,
            'repo' => $repo,
            'branch' => $branch,
            'detected' => $detected,
            'steps' => $steps,
            'warnings' => $warnings,
            'suggested' => [
                'name' => strtolower(preg_replace('/[^A-Za-z0-9-]+/', '-', $name)) ?: 'app',
                'build_pack' => $detected['suggested_build_pack'] ?? 'railpack',
                'port' => $detected['suggested_port'] ?? 3000,
                'install_command' => $detected['suggested_install_command'] ?? null,
                'build_command' => $detected['suggested_build_command'] ?? null,
                'start_command' => $detected['suggested_start_command'] ?? null,
                'base_directory' => $detected['suggested_root_directory'] ?? null,
            ],
        ];

        $run = SpaceMigrationRun::query()->create([
            'team_id' => $teamId,
            'provider' => $provider,
            'source_url' => $repo,
            'status' => 'planned',
            'plan' => $plan,
        ]);

        return response()->json(['uuid' => $run->uuid, 'plan' => $plan], 201);
    }

    public function runMigration(Request $request, string $uuid): JsonResponse
    {
        $teamId = $this->teamId();
        if ($teamId === null) {
            return invalidTokenResponse();
        }

        $run = SpaceMigrationRun::query()->where('team_id', $teamId)->where('uuid', $uuid)->first();
        if (! $run) {
            return response()->json(['message' => 'Migration plan not found.'], 404);
        }
        if ($run->status === 'deployed') {
            return response()->json(['message' => 'This migration was already deployed.'], 409);
        }

        $data = $request->validate([
            'env' => ['nullable', 'string', 'max:100000'],
        ]);

        $user = $request->user();
        if ($limit = SpacePlans::enforce($user, 'applications')) {
            return $limit;
        }

        $plan = $run->plan ?? [];
        $repo = (string) ($plan['repo'] ?? '');
        if (! str_contains($repo, '/')) {
            return response()->json(['message' => 'The migration plan has no repository.'], 422);
        }
        [$owner, $name] = explode('/', $repo, 2);
        $suggested = $plan['suggested'] ?? [];
        if ($limit = SpacePlans::enforceBuildPack($user, $suggested['build_pack'] ?? null)) {
            return $limit;
        }

        $project = Project::query()
            ->where('team_id', $teamId)
            ->where('space_owner_id', $user->id)
            ->whereRaw('LOWER(name) = ?', [strtolower($name)])
            ->first();
        if (! $project) {
            $existing = Project::query()->where('team_id', $teamId)->where('space_owner_id', $user->id)->orderBy('id')->first();
            if ($existing && SpacePlans::enforce($user, 'projects')) {
                $project = $existing;
            } elseif (! $existing && ($limit = SpacePlans::enforce($user, 'projects'))) {
                return $limit;
            } else {
                $project = Project::query()->create([
                    'name' => $name,
                    'description' => 'Migrated from '.$run->provider,
                    'team_id' => $teamId,
                ]);
            }
        }

        try {
            $result = SpaceDeployer::createApplication(
                user: $user,
                project: $project,
                owner: $owner,
                repo: $name,
                branch: (string) ($plan['branch'] ?? 'main'),
                buildPack: (string) ($suggested['build_pack'] ?? 'railpack'),
                name: (string) ($suggested['name'] ?? $name),
                token: $user->space_github_token,
                settings: [
                    'ports_exposes' => (string) ($suggested['port'] ?? 3000),
                    'install_command' => $suggested['install_command'] ?? null,
                    'build_command' => $suggested['build_command'] ?? null,
                    'start_command' => $suggested['start_command'] ?? null,
                    'base_directory' => $suggested['base_directory'] ?? null,
                    'description' => 'Migrated from '.$run->provider,
                ],
            );
        } catch (\Throwable $e) {
            $run->update(['status' => 'failed', 'error' => $e->getMessage()]);

            return response()->json(['message' => 'Could not create the application: '.$e->getMessage()], 422);
        }

        $envImported = $this->importEnvironmentVariables($result['application'], (string) ($data['env'] ?? ''));

        $deploymentUuid = new_public_id();
        queue_application_deployment(
            application: $result['application'],
            deployment_uuid: $deploymentUuid,
            no_questions_asked: true,
            is_api: true,
        );

        $run->update([
            'status' => 'deployed',
            'application_uuid' => $result['application']->uuid,
        ]);

        return response()->json([
            'message' => 'Migration app created and the first deploy is queued.',
            'application_uuid' => $result['application']->uuid,
            'deployment_uuid' => $deploymentUuid,
            'env_imported' => $envImported,
            'run' => $run->fresh(),
        ], 201);
    }

    /**
     * One request for the dashboard: the resources, the latest deployments, the 24 day
     * activity series, and the team, with the same team and project scoping as the
     * resource endpoints. It replaces the many list calls that each page used to make.
     */
    public function overview(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        $user = $request->user();
        if ($teamId === null || ! $user) {
            abort(401);
        }

        $projects = Project::whereTeamId($teamId)
            ->when((int) $teamId === 0 && ! $user->canAccessSystemResources(), function ($query) use ($user) {
                $query->where('space_owner_id', $user->id);
            })
            ->with(['environments:id,uuid,name,project_id'])
            ->select('id', 'uuid', 'name', 'description', 'created_at', 'updated_at')
            ->get();

        $environmentIds = $projects->flatMap->environments->pluck('id')->all();

        $applications = empty($environmentIds)
            ? collect()
            : Application::ownedByCurrentTeamAPI($teamId)
                ->whereIn('environment_id', $environmentIds)
                ->select('id', 'uuid', 'name', 'description', 'fqdn', 'git_repository', 'git_branch', 'build_pack', 'status', 'created_at', 'updated_at')
                ->get();

        $applicationIds = $applications->pluck('id')->map(fn ($id) => (string) $id)->all();
        $applicationUuids = $applications->pluck('uuid', 'id');

        $databaseModels = [
            'postgresql' => StandalonePostgresql::class,
            'mysql' => StandaloneMysql::class,
            'mariadb' => StandaloneMariadb::class,
            'mongodb' => StandaloneMongodb::class,
            'redis' => StandaloneRedis::class,
            'keydb' => StandaloneKeydb::class,
            'dragonfly' => StandaloneDragonfly::class,
            'clickhouse' => StandaloneClickhouse::class,
            'sqlite' => StandaloneSqlite::class,
        ];
        $databases = collect();
        foreach ($databaseModels as $type => $model) {
            if (empty($environmentIds)) {
                break;
            }
            $databases = $databases->concat(
                $model::query()
                    ->whereIn('environment_id', $environmentIds)
                    ->select('uuid', 'name', 'description', 'status', 'image', 'created_at', 'updated_at')
                    ->get()
                    ->map(fn ($database) => [
                        'uuid' => $database->uuid,
                        'name' => $database->name,
                        'description' => $database->description,
                        'status' => $database->status,
                        'type' => $type,
                        'database_type' => $type,
                        'image' => $database->image,
                        'created_at' => optional($database->created_at)?->toIso8601String(),
                        'updated_at' => optional($database->updated_at)?->toIso8601String(),
                    ])
            );
        }

        $services = empty($environmentIds)
            ? collect()
            : Service::query()
                ->whereIn('environment_id', $environmentIds)
                ->select('uuid', 'name', 'description', 'status', 'created_at', 'updated_at')
                ->get()
                ->map(fn (Service $service) => [
                    'uuid' => $service->uuid,
                    'name' => $service->name,
                    'description' => $service->description,
                    'status' => $service->status,
                    'created_at' => optional($service->created_at)?->toIso8601String(),
                    'updated_at' => optional($service->updated_at)?->toIso8601String(),
                ]);

        $serverQuery = Server::query()
            ->where(function ($query) use ($teamId, $user): void {
                $query->where('team_id', $teamId);
                if (SpacePlans::isSpaceAccount($user)) {
                    $query->orWhere('team_id', 0);
                }
            })
            ->with(['settings:id,server_id,is_reachable,is_usable'])
            ->select('id', 'uuid', 'name', 'description', 'team_id', 'ip', 'user', 'port', 'created_at', 'updated_at');

        $isSpaceAccount = SpacePlans::isSpaceAccount($user);
        $servers = $serverQuery->get()->map(function (Server $server) use ($isSpaceAccount) {
            $isPlatform = $isSpaceAccount && (int) $server->team_id === 0;
            $settings = $server->settings;
            $reachable = $settings ? (bool) $settings->is_reachable : true;

            return [
                'uuid' => $server->uuid,
                'name' => $isPlatform ? 'Space Cloud' : $server->name,
                'description' => $isPlatform ? 'Managed by Space' : $server->description,
                'ip' => $isPlatform ? null : $server->ip,
                'user' => $isPlatform ? null : $server->user,
                'port' => $isPlatform ? null : $server->port,
                'is_reachable' => $reachable,
                'is_usable' => $settings?->is_usable ?? true,
                'status' => $reachable ? 'running' : 'stopped',
                'created_at' => optional($server->created_at)?->toIso8601String(),
                'updated_at' => optional($server->updated_at)?->toIso8601String(),
            ];
        });

        $deploymentQuery = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->when(! empty($applicationIds), fn ($query) => $query->whereIn('application_id', $applicationIds))
            ->when(empty($applicationIds), fn ($query) => $query->whereRaw('1 = 0'));

        $deployments = $deploymentQuery
            ->latest('id')
            ->limit(30)
            ->get(['id', 'application_id', 'application_name', 'deployment_uuid', 'status', 'commit', 'commit_message', 'created_at', 'finished_at', 'updated_at'])
            ->map(fn (ApplicationDeploymentQueue $deployment) => [
                'uuid' => $deployment->deployment_uuid,
                'deployment_uuid' => $deployment->deployment_uuid,
                'application_uuid' => $applicationUuids->get($deployment->application_id),
                'application_name' => $deployment->application_name,
                'status' => $deployment->status,
                'commit' => $deployment->commit,
                'commit_message' => $deployment->commit_message,
                'created_at' => optional($deployment->created_at)?->toIso8601String(),
                'finished_at' => optional($deployment->finished_at)?->toIso8601String(),
                'updated_at' => optional($deployment->updated_at)?->toIso8601String(),
            ]);

        $activityRows = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->when(! empty($applicationIds), fn ($query) => $query->whereIn('application_id', $applicationIds))
            ->when(empty($applicationIds), fn ($query) => $query->whereRaw('1 = 0'))
            ->where('created_at', '>=', now()->subDays(23)->startOfDay())
            ->get(['created_at', 'status'])
            ->groupBy(fn (ApplicationDeploymentQueue $deployment) => $deployment->created_at->toDateString());

        $activity = collect(range(23, 0))->map(function (int $daysAgo) use ($activityRows) {
            $date = now()->subDays($daysAgo);
            $items = $activityRows->get($date->toDateString(), collect());

            return [
                'day' => $date->format('M j'),
                'deploys' => $items->count(),
                'failed' => $items->where('status', 'failed')->count(),
            ];
        })->values();

        $team = $user->teams()->where('teams.id', $teamId)->first();

        return response()->json([
            'team' => $team ? [
                'id' => $team->id,
                'uuid' => $team->uuid,
                'name' => $team->name,
                'description' => $team->description,
                'created_at' => optional($team->created_at)?->toIso8601String(),
            ] : null,
            'projects' => $projects->map(fn (Project $project) => [
                'uuid' => $project->uuid,
                'name' => $project->name,
                'description' => $project->description,
                'created_at' => optional($project->created_at)?->toIso8601String(),
                'updated_at' => optional($project->updated_at)?->toIso8601String(),
                'environments' => $project->environments->map(fn ($environment) => [
                    'uuid' => $environment->uuid,
                    'name' => $environment->name,
                ])->values(),
            ])->values(),
            'applications' => $applications->map(fn (Application $application) => [
                'uuid' => $application->uuid,
                'name' => $application->name,
                'description' => $application->description,
                'fqdn' => $application->fqdn,
                'git_repository' => $application->git_repository,
                'git_branch' => $application->git_branch,
                'build_pack' => $application->build_pack,
                'status' => $application->status,
                'created_at' => optional($application->created_at)?->toIso8601String(),
                'updated_at' => optional($application->updated_at)?->toIso8601String(),
            ])->values(),
            'databases' => $databases->values(),
            'services' => $services->values(),
            'servers' => $servers->values(),
            'deployments' => $deployments->values(),
            'activity' => $activity,
            'build_queue' => SpaceDeploymentProgress::queueSummary($teamId),
            'generated_at' => now()->toIso8601String(),
        ]);
    }

    /**
     * The recent deployments of the team, without a history request per application.
     */
    public function recentDeployments(Request $request): JsonResponse
    {
        $teamId = $this->teamId();
        $user = $request->user();
        if ($teamId === null || ! $user) {
            abort(401);
        }

        $validated = $request->validate([
            'limit' => ['nullable', 'integer', 'min:1', 'max:200'],
        ]);

        $projects = Project::whereTeamId($teamId)
            ->when((int) $teamId === 0 && ! $user->canAccessSystemResources(), function ($query) use ($user) {
                $query->where('space_owner_id', $user->id);
            })
            ->with(['environments:id,uuid,name,project_id'])
            ->select('id', 'uuid')
            ->get();

        $environmentIds = $projects->flatMap->environments->pluck('id')->all();
        $applications = empty($environmentIds)
            ? collect()
            : Application::ownedByCurrentTeamAPI($teamId)
                ->whereIn('environment_id', $environmentIds)
                ->select('id', 'uuid')
                ->get();

        $applicationIds = $applications->pluck('id')->map(fn ($id) => (string) $id)->all();
        if (empty($applicationIds)) {
            return response()->json(['deployments' => []]);
        }

        $deployments = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->whereIn('application_id', $applicationIds)
            ->latest('id')
            ->limit($validated['limit'] ?? 60)
            ->get(['id', 'application_id', 'application_name', 'deployment_uuid', 'status', 'commit', 'commit_message', 'created_at', 'finished_at', 'updated_at'])
            ->map(fn (ApplicationDeploymentQueue $deployment) => [
                'uuid' => $deployment->deployment_uuid,
                'deployment_uuid' => $deployment->deployment_uuid,
                'application_uuid' => $applications->firstWhere('id', $deployment->application_id)?->uuid,
                'application_name' => $deployment->application_name,
                'status' => $deployment->status,
                'commit' => $deployment->commit,
                'commit_message' => $deployment->commit_message,
                'created_at' => optional($deployment->created_at)?->toIso8601String(),
                'finished_at' => optional($deployment->finished_at)?->toIso8601String(),
                'updated_at' => optional($deployment->updated_at)?->toIso8601String(),
            ])->values();

        return response()->json([
            'deployments' => $deployments,
            'build_queue' => SpaceDeploymentProgress::queueSummary($teamId),
        ]);
    }

    public function live(Request $request): StreamedResponse|JsonResponse
    {
        $teamId = $this->teamId();
        $user = $request->user();
        if ($teamId === null || ! $user) {
            abort(401);
        }

        if ($request->boolean('once')) {
            return response()->json($this->livePayload($teamId, $user));
        }

        return response()->stream(function () use ($teamId, $user): void {
            @set_time_limit(0);
            $last = null;
            for ($i = 0; $i < 30; $i++) {
                $payload = $this->livePayload($teamId, $user);
                $encoded = json_encode($payload, JSON_UNESCAPED_SLASHES);
                if ($encoded !== false && $encoded !== $last) {
                    echo "event: snapshot\n";
                    echo 'data: '.$encoded."\n\n";
                    $last = $encoded;
                } else {
                    echo "event: heartbeat\n";
                    echo 'data: '.json_encode(['at' => now()->toIso8601String()])."\n\n";
                }
                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                @flush();
                if ($i < 29) {
                    sleep(2);
                }
            }
        }, 200, [
            'Content-Type' => 'text/event-stream',
            'Cache-Control' => 'no-cache, no-transform',
            'Connection' => 'keep-alive',
            'X-Accel-Buffering' => 'no',
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function livePayload(int $teamId, $user): array
    {
        $deployments = ApplicationDeploymentQueue::ownedByTeam($teamId)
            ->latest('id')
            ->limit(20)
            ->get()
            ->map(fn (ApplicationDeploymentQueue $deployment): array => [
                'uuid' => $deployment->deployment_uuid,
                'application_uuid' => $deployment->application?->uuid,
                'application_name' => $deployment->application_name,
                'status' => $deployment->status,
                'commit' => $deployment->commit,
                'commit_message' => $deployment->commit_message,
                'created_at' => optional($deployment->created_at)?->toIso8601String(),
                'finished_at' => optional($deployment->finished_at)?->toIso8601String(),
            ]);

        $events = SpaceAlertEvent::query()
            ->where('team_id', $teamId)
            ->whereNull('acknowledged_at')
            ->latest()
            ->limit(5)
            ->get()
            ->map(fn (SpaceAlertEvent $event): array => [
                'uuid' => $event->uuid,
                'severity' => $event->severity,
                'title' => $event->title,
                'created_at' => optional($event->created_at)?->toIso8601String(),
            ]);

        $applications = Application::ownedByCurrentTeamAPI($teamId)
            ->get(['uuid', 'name', 'status', 'fqdn'])
            ->map(fn (Application $application): array => [
                'uuid' => $application->uuid,
                'name' => $application->name,
                'status' => $application->status,
                'fqdn' => $application->fqdn,
            ]);

        $services = Service::query()
            ->whereHas('environment.project', fn ($query) => $query->where('team_id', $teamId))
            ->get(['uuid', 'name'])
            ->map(fn (Service $service): array => [
                'uuid' => $service->uuid,
                'name' => $service->name,
                'status' => $service->status,
            ]);

        $previews = ApplicationPreview::query()
            ->whereHas('application.environment.project', fn ($query) => $query->where('team_id', $teamId))
            ->latest('id')
            ->limit(20)
            ->get(['uuid', 'application_id', 'pull_request_id', 'status', 'fqdn'])
            ->map(fn (ApplicationPreview $preview): array => [
                'uuid' => $preview->uuid,
                'application_uuid' => $preview->application?->uuid,
                'pull_request_id' => $preview->pull_request_id,
                'status' => $preview->status,
                'fqdn' => $preview->fqdn,
            ]);

        return [
            'at' => now()->toIso8601String(),
            'deployments' => $deployments,
            'alerts' => $events,
            'applications' => $applications,
            'services' => $services,
            'previews' => $previews,
            'build_queue' => SpaceDeploymentProgress::queueSummary($teamId),
            'cost' => SpaceCosts::estimate($user, $teamId),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function alertRules(bool $partial = false): array
    {
        $presence = $partial ? 'sometimes' : 'required';

        return [
            'name' => [$presence, 'string', 'max:120'],
            'type' => [$presence, 'string', 'in:'.implode(',', SpaceAlertRule::TYPES)],
            'target_type' => ['nullable', 'string', 'in:application,server,database,service,team'],
            'target_uuid' => ['nullable', 'string', 'max:64'],
            'metric' => ['nullable', 'string', 'max:64'],
            'comparator' => ['nullable', 'string', 'in:gt,gte,lt,lte'],
            'threshold' => ['nullable', 'numeric'],
            'window_minutes' => ['nullable', 'integer', 'min:5', 'max:1440'],
            'channels' => ['nullable', 'array'],
            'channels.*' => ['string', 'in:email,webhook'],
            'webhook_url' => ['nullable', 'url', 'max:2048'],
            'enabled' => ['nullable', 'boolean'],
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function alertPayload(Request $request, ?SpaceAlertRule $rule = null): array
    {
        return [
            'name' => $request->input('name', $rule?->name),
            'type' => $request->input('type', $rule?->type),
            'target_type' => $request->input('target_type', $rule?->target_type),
            'target_uuid' => $request->input('target_uuid', $rule?->target_uuid),
            'metric' => $request->input('metric', $rule?->metric),
            'comparator' => $request->input('comparator', $rule?->comparator),
            'threshold' => $request->input('threshold', $rule?->threshold),
            'window_minutes' => (int) $request->input('window_minutes', $rule?->window_minutes ?? 15),
            'channels' => $request->input('channels', $rule?->channels ?? ['email']),
            'webhook_url' => $request->input('webhook_url', $rule?->webhook_url),
            'enabled' => (bool) $request->input('enabled', $rule?->enabled ?? true),
        ];
    }

    private function recordEvent(SpaceAlertRule $rule, string $title, string $body, array $metadata = [], string $severity = 'warning'): SpaceAlertEvent
    {
        return SpaceAlertEvent::query()->create([
            'team_id' => $rule->team_id,
            'rule_id' => $rule->id,
            'severity' => $severity,
            'title' => $title,
            'body' => $body,
            'metadata' => $metadata,
        ]);
    }

    private function deliver(SpaceAlertRule $rule, SpaceAlertEvent $event): void
    {
        $channels = $rule->channels ?? [];
        if (in_array('webhook', $channels, true)) {
            $url = $rule->webhook_url;
            if (filled($url) && filter_var($url, FILTER_VALIDATE_URL)) {
                try {
                    Http::timeout(8)->post($url, [
                        'event' => $event->title,
                        'body' => $event->body,
                        'severity' => $event->severity,
                        'team_id' => $rule->team_id,
                    ]);
                } catch (\Throwable) {
                    // A failed notification must not break the rule.
                }
            }
        }
        $rule->update(['last_triggered_at' => now()]);
    }

    /**
     * @return array{0: string, 1: string}|null
     */
    private function normalizeRepo(string $value): ?array
    {
        $value = trim($value);
        if (preg_match('~github\.com/([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)~i', $value, $m)) {
            return [$m[1], preg_replace('/\.git$/i', '', $m[2])];
        }
        if (preg_match('~^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)$~', $value, $m)) {
            return [$m[1], preg_replace('/\.git$/i', '', $m[2])];
        }

        return null;
    }

    private function teamId(): ?int
    {
        $teamId = getTeamIdFromToken();

        return is_null($teamId) ? null : (int) $teamId;
    }

    private function deploymentForTeam(int $teamId, string $uuid): ?ApplicationDeploymentQueue
    {
        return ApplicationDeploymentQueue::query()
            ->ownedByTeam($teamId)
            ->visibleToCurrentActor()
            ->with('application')
            ->where('deployment_uuid', $uuid)
            ->first();
    }

    /**
     * @return array{enabled: bool, provider: string|null, repository: string|null, branch: string|null, github_connected: bool, webhook_url: string, webhook: array<string, mixed>|null, branch_note: string|null, message: string|null}
     */
    private function autoDeployPayload(User $user, Application $application): array
    {
        $repository = $this->githubRepository($application);
        $payload = [
            'enabled' => (bool) $application->settings->is_auto_deploy_enabled,
            'provider' => $repository ? 'github' : null,
            'repository' => $repository ? implode('/', $repository) : null,
            'branch' => $application->git_branch,
            'github_connected' => $this->usesGithubAppSource($application) || filled($user->space_github_token),
            'webhook_url' => $this->githubWebhookUrl(),
            'webhook' => null,
            'branch_note' => $application->git_branch
                ? 'Space deploys pushes to '.$application->git_branch.'. Pushes to any other branch are ignored.'
                : null,
            'message' => null,
        ];

        if (! $repository) {
            $payload['message'] = 'Automatic deploy is available for GitHub repositories.';

            return $payload;
        }

        if ($this->usesGithubAppSource($application)) {
            $payload['webhook'] = [
                'configured' => true,
                'id' => null,
                'active' => true,
                'events' => ['push'],
                'url' => $this->githubWebhookUrl(),
                'managed_by' => 'github-app',
            ];
            $payload['message'] = 'The GitHub App sends push events for this repository.';

            return $payload;
        }

        if (blank($user->space_github_token)) {
            $payload['message'] = 'Connect GitHub in Settings to create and check the push webhook.';

            return $payload;
        }

        try {
            $payload['webhook'] = $this->githubWebhookStatus($user, $repository);
        } catch (\Throwable $e) {
            $payload['message'] = userErrorMessage($e);
        }

        return $payload;
    }

    private function usesGithubAppSource(Application $application): bool
    {
        return $application->source_type === GithubApp::class && filled($application->source_id);
    }

    /**
     * @param  array{0: string, 1: string}  $repository
     * @return array{configured: bool, id: int|null, active: bool|null, events: array<int, string>, url: string}
     */
    private function githubWebhookStatus(User $user, array $repository): array
    {
        $url = $this->githubWebhookUrl();
        $hooks = $this->githubClient($user)
            ->get($this->githubApiPath($repository).'/hooks?per_page=100');

        if ($hooks->failed()) {
            throw new \RuntimeException($this->githubErrorMessage($hooks->json('message'), 'GitHub could not read the repository webhooks.'));
        }

        $hook = collect($hooks->json())->first(function ($candidate) use ($url): bool {
            $hookUrl = data_get($candidate, 'config.url');

            return is_string($hookUrl) && rtrim($hookUrl, '/') === $url;
        });

        if (! is_array($hook)) {
            return ['configured' => false, 'id' => null, 'active' => null, 'events' => [], 'url' => $url];
        }

        return [
            'configured' => true,
            'id' => isset($hook['id']) ? (int) $hook['id'] : null,
            'active' => isset($hook['active']) ? (bool) $hook['active'] : null,
            'events' => array_values(array_filter((array) ($hook['events'] ?? []), 'is_string')),
            'url' => $url,
        ];
    }

    /**
     * @param  array{0: string, 1: string}  $repository
     */
    private function ensureGithubWebhook(User $user, Application $application, array $repository): void
    {
        $secret = (string) $application->manual_webhook_secret_github;
        if ($secret === '') {
            $secret = str()->random(40);
            $application->manual_webhook_secret_github = $secret;
            $application->save();
        }

        $body = [
            'name' => 'web',
            'active' => true,
            'events' => ['push'],
            'config' => [
                'url' => $this->githubWebhookUrl(),
                'content_type' => 'json',
                'secret' => $secret,
                'insecure_ssl' => '0',
            ],
        ];
        $status = $this->githubWebhookStatus($user, $repository);
        $client = $this->githubClient($user);
        $response = $status['configured'] && $status['id']
            ? $client->patch($this->githubApiPath($repository).'/hooks/'.$status['id'], $body)
            : $client->post($this->githubApiPath($repository).'/hooks', $body);

        if ($response->failed()) {
            throw new \RuntimeException($this->githubErrorMessage($response->json('message'), 'GitHub could not create the push webhook. Reconnect GitHub with repository access and try again.'));
        }
    }

    /**
     * @param  array{0: string, 1: string}  $repository
     */
    private function deleteGithubWebhook(User $user, array $repository): void
    {
        $status = $this->githubWebhookStatus($user, $repository);
        if (! $status['configured'] || ! $status['id']) {
            return;
        }

        $response = $this->githubClient($user)
            ->delete($this->githubApiPath($repository).'/hooks/'.$status['id']);

        if ($response->failed() && $response->status() !== 404) {
            throw new \RuntimeException($this->githubErrorMessage($response->json('message'), 'GitHub could not remove the push webhook.'));
        }
    }

    /**
     * @return array{0: string, 1: string}|null
     */
    private function githubRepository(Application $application): ?array
    {
        $repository = trim((string) $application->git_repository);
        if ($repository === '') {
            return null;
        }

        if (preg_match('~github\.com[/:]([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+?)(?:\.git)?$~i', $repository, $matches)) {
            return [$matches[1], preg_replace('/\.git$/i', '', $matches[2])];
        }

        if (preg_match('~^([A-Za-z0-9_.-]+)/([A-Za-z0-9_.-]+)$~', $repository, $matches)) {
            return [$matches[1], preg_replace('/\.git$/i', '', $matches[2])];
        }

        return null;
    }

    private function githubClient(User $user): PendingRequest
    {
        return Http::withToken((string) $user->space_github_token)
            ->withHeaders([
                'Accept' => 'application/vnd.github+json',
                'X-GitHub-Api-Version' => '2022-11-28',
            ])
            ->acceptJson()
            ->timeout(15);
    }

    /**
     * @param  array{0: string, 1: string}  $repository
     */
    private function githubApiPath(array $repository): string
    {
        return 'https://api.github.com/repos/'.rawurlencode($repository[0]).'/'.rawurlencode($repository[1]);
    }

    private function githubWebhookUrl(): string
    {
        return rtrim((string) config('app.url'), '/').'/webhooks/source/github/events/manual';
    }

    private function githubErrorMessage(mixed $message, string $fallback): string
    {
        return is_string($message) && trim($message) !== '' ? $message : $fallback;
    }

    private function importEnvironmentVariables(Application $application, string $text): int
    {
        $imported = 0;
        $seen = [];

        foreach (preg_split('/\r\n|\r|\n/', $text) ?: [] as $line) {
            $line = trim($line);
            if ($line === '' || str_starts_with($line, '#')) {
                continue;
            }
            if (str_starts_with($line, 'export ')) {
                $line = trim(substr($line, 7));
            }
            if (! str_contains($line, '=')) {
                continue;
            }

            [$key, $value] = explode('=', $line, 2);
            $key = trim($key);
            $value = trim($value);
            if (! preg_match('/^[A-Za-z_][A-Za-z0-9_]*$/', $key) || isset($seen[$key])) {
                continue;
            }
            if (strlen($value) >= 2 && (($value[0] === '"' && $value[-1] === '"') || ($value[0] === "'" && $value[-1] === "'"))) {
                $value = substr($value, 1, -1);
            }

            $seen[$key] = true;
            $application->environment_variables()->updateOrCreate(
                ['key' => $key],
                [
                    'value' => $value,
                    'is_preview' => false,
                    'is_literal' => false,
                    'is_runtime' => true,
                    'is_buildtime' => true,
                ],
            );
            $imported++;
        }

        return $imported;
    }
}
