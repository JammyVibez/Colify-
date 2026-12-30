<?php

use App\Http\Controllers\Controller;
use App\Http\Controllers\FileBrowserDownloadController;
use App\Http\Controllers\ImageScanSbomController;
use App\Http\Controllers\OauthController;
use App\Http\Controllers\ProfileAvatarController;
use App\Http\Controllers\ProjectIconController;
use App\Http\Controllers\TeamAvatarController;
use App\Http\Controllers\UploadController;
use App\Http\Middleware\CheckForcePasswordReset;
use App\Http\Middleware\DecideWhatToDoWithUser;
use App\Http\Middleware\EnsureTeamWideAccess;
use App\Http\Middleware\RequireTeamTwoFactor;
use App\Http\Middleware\VerifyCsrfToken;
use App\Models\ScheduledDatabaseBackupExecution;
use App\Models\ScheduledVolumeBackupExecution;
use App\Models\ServiceDatabase;
use App\Services\TerminalSessionService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Symfony\Component\HttpFoundation\File\Exception\FileNotFoundException;

/*
|--------------------------------------------------------------------------
| Backend routes
|--------------------------------------------------------------------------
|
| Space (Next.js) is the only UI. This file keeps the backend endpoints that
| the API, webhooks, deploy engine, auth, terminal, downloads, and mail links
| need. Old UI URLs redirect to Space through the RedirectToSpace middleware
| and the legacy named routes at the bottom of this file.
|
*/

Route::post('/forgot-password', [Controller::class, 'forgot_password'])->name('password.forgot')->middleware('throttle:forgot-password');
Route::get('/realtime', [Controller::class, 'realtime_test'])->middleware('auth');
Route::get('/verify', [Controller::class, 'verify'])->middleware('auth')->name('verify.email');
Route::get('/email/verify/{id}/{hash}', [Controller::class, 'email_verify'])->middleware(['auth'])->name('verify.verify');

// The invitation link acts for the invited user, so the state of a logged-in user must not redirect it.
Route::withoutMiddleware([CheckForcePasswordReset::class, DecideWhatToDoWithUser::class, RequireTeamTwoFactor::class])->group(function () {
    Route::get('/auth/link', [Controller::class, 'link'])->name('auth.link');
    Route::post('/auth/link', [Controller::class, 'acceptLink'])->middleware('throttle:magic-link')->name('auth.link.accept');
});

Route::get('/auth/{provider}/redirect', [OauthController::class, 'redirect'])->name('auth.redirect');
Route::get('/auth/{provider}/callback', [OauthController::class, 'callback'])->name('auth.callback');

// Local/testing preview for the Laravel debug renderer (never in production).
if (app()->environment(['local', 'testing'])) {
    Route::get('/__exception', function () {
        throw new RuntimeException('Testing Laravel exception page');
    })->name('dev.exception-preview');

    Route::get('/__error/{code}', function (string $code) {
        $allowed = ['400', '401', '402', '403', '404', '419', '429', '500', '503'];
        abort_unless(in_array($code, $allowed, true), 404);

        $messages = [
            '400' => 'The request could not be understood by the server due to malformed syntax.',
            '401' => 'You don\'t have permission to access this page.',
            '402' => 'A valid subscription or payment is required to continue.',
            '403' => 'You don\'t have permission to access this page.',
            '404' => 'Sorry, we couldn\'t find the page you\'re looking for.',
            '419' => 'Your session has expired. Please log in again to continue.',
            '429' => 'You\'re making too many requests. Please wait a few seconds before trying again.',
            '500' => 'Example server error: connection to the database timed out.',
            '503' => 'Service unavailable. Be right back. Thanks for your patience.',
        ];

        abort((int) $code, $messages[$code]);
    })->where('code', '[0-9]{3}')->name('dev.error-preview');
}

Route::middleware(['auth', 'verified'])->group(function () {
    Route::prefix('invitations')->group(function () {
        Route::get('/{uuid}', [Controller::class, 'showInvitation'])->name('team.invitation.show');
        Route::post('/{uuid}', [Controller::class, 'acceptInvitation'])->name('team.invitation.accept');
    });

    Route::get('/profile/avatar', ProfileAvatarController::class)->name('profile.avatar');
    Route::get('/project/{project_uuid}/icon', ProjectIconController::class)->name('project.icon');
    Route::get('/team/{team_id}/avatar', TeamAvatarController::class)->whereNumber('team_id')->name('team.avatar');
    Route::get('/team/members/{user_id}/avatar', ProfileAvatarController::class)->whereNumber('user_id')->name('team.member.avatar');

    Route::get('/files/download/{token}', FileBrowserDownloadController::class)->name('project.files.download')->middleware('can.access.terminal');

    Route::prefix('terminal')->group(function () {
        Route::post('/auth', function () {
            if (auth()->check()) {
                return response()->json(['authenticated' => true], 200);
            }

            return response()->json(['authenticated' => false], 401);
        })->name('terminal.auth')->middleware('can.access.terminal');

        Route::post('/auth/ips', function () {
            if (auth()->check()) {
                $team = auth()->user()->currentTeam();
                $ipAddresses = $team->servers
                    ->where('settings.is_terminal_enabled', true)
                    ->pluck('ip')
                    ->filter()
                    ->values();

                if (isDev()) {
                    $ipAddresses = $ipAddresses->merge([
                        'coolify-testing-host',
                        'host.docker.internal',
                        'localhost',
                        '127.0.0.1',
                        base_ip(),
                    ])->filter()->unique()->values();
                }

                return response()->json(['ipAddresses' => $ipAddresses->all()], 200);
            }

            return response()->json(['ipAddresses' => []], 401);
        })->name('terminal.auth.ips')->middleware('can.access.terminal');

        Route::post('/session', function (Request $request, TerminalSessionService $terminalSessionService) {
            $request->validate(['token' => ['required', 'string', 'size:64']]);

            return response()->json($terminalSessionService->redeem($request->user(), $request->string('token')->toString()));
        })->name('terminal.session')->middleware('can.access.terminal');

        // No page gates: the check uses the team of the server, and the user can switch teams in another tab.
        Route::post('/session/check', function (Request $request, TerminalSessionService $terminalSessionService) {
            $request->validate(['session_id' => ['required', 'string', 'size:64']]);
            $terminalSessionService->check($request->user(), $request->string('session_id')->toString());

            return response()->json(['active' => true]);
        })->name('terminal.session.check')->withoutMiddleware([CheckForcePasswordReset::class, DecideWhatToDoWithUser::class, RequireTeamTwoFactor::class, EnsureTeamWideAccess::class]);
    });

    Route::post('/upload/backup/{databaseUuid}', [UploadController::class, 'upload'])->name('upload.backup');
    Route::get('/download/backup/{executionId}', function () {
        try {
            $exeuctionId = request()->route('executionId');
            $execution = ScheduledDatabaseBackupExecution::where('id', $exeuctionId)->first();
            $execution_team_id = $execution?->scheduledDatabaseBackup?->database?->team()?->id;
            // The same answer for a backup of another team, so that the numbers of the backups stay private.
            if (is_null($execution_team_id) || ! auth()->user()->teams()->whereKey($execution_team_id)->exists()) {
                return response()->json(['message' => 'Backup not found.'], 404);
            }
            if (RequireTeamTwoFactor::blocks(auth()->user(), [$execution_team_id])) {
                return response()->json(['message' => RequireTeamTwoFactor::MESSAGE], 403);
            }
            if (! auth()->user()->can('manageBackups', $execution->scheduledDatabaseBackup->database)) {
                return response()->json(['message' => 'You need write access on this database to download its backups.'], 403);
            }
            $filename = data_get($execution, 'filename');
            if (! $execution->local_storage_deleted && filled($filename)) {
                if ($execution->scheduledDatabaseBackup->database->getMorphClass() === ServiceDatabase::class) {
                    $server = $execution->scheduledDatabaseBackup->database->service->destination->server;
                } else {
                    $server = $execution->scheduledDatabaseBackup->database->destination->server;
                }

                try {
                    return streamBackupFromServer($server, $filename, 'application/octet-stream');
                } catch (FileNotFoundException) {
                    // Fall back to an S3 copy.
                }
            }

            // Only storages of the team that owns the database can serve the copy.
            $s3Download = is_null($execution_team_id)
                ? null
                : $execution->s3Download($execution_team_id, $execution->scheduledDatabaseBackup->s3_storage_id);
            if ($s3Download) {
                return $s3Download;
            }

            if ($execution->scheduledDatabaseBackup->disable_local_backup && $execution->scheduledDatabaseBackup->save_s3) {
                return response()->json(['message' => 'Backup not available locally, but available on S3.'], 404);
            }

            return response()->json(['message' => 'Backup not found locally on the server.'], 404);
        } catch (Throwable $e) {
            return response()->json(['message' => 'Failed to download backup.'], 500);
        }
    })->name('download.backup');

    Route::get('/download/volume-backup/{executionId}', function () {
        try {
            $execution = ScheduledVolumeBackupExecution::query()
                ->with('scheduledVolumeBackup.backupable.resource')
                ->find(request()->route('executionId'));
            $execution_team_id = $execution?->scheduledVolumeBackup?->team_id;
            if (is_null($execution_team_id) || ! auth()->user()->teams()->whereKey($execution_team_id)->exists()) {
                return response()->json(['message' => 'Backup not found.'], 404);
            }
            if (RequireTeamTwoFactor::blocks(auth()->user(), [$execution_team_id])) {
                return response()->json(['message' => RequireTeamTwoFactor::MESSAGE], 403);
            }
            $resource = $execution->scheduledVolumeBackup->targetResource();
            if (is_null($resource) || ! auth()->user()->can('update', $resource)) {
                return response()->json(['message' => 'You need write access on this resource to download its backups.'], 403);
            }
            if (blank($execution->filename)) {
                return response()->json(['message' => 'Backup not found locally on the server.'], 404);
            }

            $server = $execution->local_storage_deleted ? null : $execution->scheduledVolumeBackup->server();
            if ($server) {
                try {
                    return streamBackupFromServer($server, $execution->filename, 'application/gzip');
                } catch (FileNotFoundException) {
                    // Fall back to an S3 copy.
                }
            }

            // Only storages of the team that owns the backup can serve the copy.
            $s3Download = $execution->s3Download($execution->scheduledVolumeBackup->team_id, $execution->s3_storage_id);
            if ($s3Download) {
                return $s3Download;
            }

            if (! $execution->local_storage_deleted && ! $server) {
                return response()->json(['message' => 'Server not found.'], 404);
            }

            return response()->json(['message' => 'Backup not found locally on the server.'], 404);
        } catch (Throwable) {
            return response()->json(['message' => 'Failed to download backup.'], 500);
        }
    })->name('download.volume-backup');
});

// Called by the terminal server when a PTY ends, also after a logout. The secret session id authenticates it.
Route::post('/terminal/session/end', function (Request $request, TerminalSessionService $terminalSessionService) {
    $request->validate([
        'session_id' => ['required', 'string', 'size:64'],
        'reason' => ['required', 'string', 'in:exited,disconnected,replaced,rejected,idle,max_duration,revoked'],
    ]);
    $terminalSessionService->end($request->string('session_id')->toString(), $request->string('reason')->toString());

    return response()->noContent();
})->name('terminal.session.end')->withoutMiddleware(VerifyCsrfToken::class);

/*
|--------------------------------------------------------------------------
| Legacy named routes
|--------------------------------------------------------------------------
|
| Links in mail, notifications, API responses, and backend redirects still use
| the old route names. They now point to the matching Space page. A browser
| request to an old URL is also caught by RedirectToSpace before it gets here.
|
*/

Route::get('/login', fn () => redirect()->away(space_url('/login')))->name('login');
Route::get('/register', fn () => redirect()->away(space_url('/register')))->name('register');
Route::get('/', fn () => redirect()->away(space_url('/dashboard')))->name('dashboard');
Route::get('/onboarding', fn () => redirect()->away(space_url('/dashboard')))->name('onboarding');
Route::get('/select-team', fn () => redirect()->away(space_url('/login')))->name('team.select');
Route::get('/two-factor-required', fn () => redirect()->away(space_url('/login')))->name('two-factor.required');
Route::get('/two-factor-challenge', fn () => redirect()->away(space_url('/login')))->name('two-factor.login');
Route::get('/force-password-reset', fn () => redirect()->away(space_url('/login')))->name('auth.force-password-reset');
Route::get('/forgot-password', fn () => redirect()->away(space_url('/forgot-password')))->name('password.request');
Route::get('/reset-password/{token}', fn (string $token) => redirect()->away(space_url('/reset-password?'.http_build_query([
    'token' => $token,
    'email' => (string) request()->query('email', ''),
]))))->name('password.reset');

Route::get('/settings', fn () => redirect()->away(space_url('/settings')))->name('settings.index');
Route::get('/settings/{section}', fn (string $section) => redirect()->away(space_url('/settings')))
    ->whereIn('section', ['advanced', 'backup', 'updates', 'oauth', 'image-scanning', 'email'])
    ->name('settings.section');
Route::get('/settings/advanced', fn () => redirect()->away(space_url('/settings')))->name('settings.advanced');
Route::get('/settings/backup', fn () => redirect()->away(space_url('/settings')))->name('settings.backup');
Route::get('/settings/updates', fn () => redirect()->away(space_url('/settings')))->name('settings.updates');
Route::get('/settings/email', fn () => redirect()->away(space_url('/settings')))->name('settings.email');
Route::get('/settings/oauth', fn () => redirect()->away(space_url('/settings')))->name('settings.oauth');
Route::get('/settings/oauth/{provider}', fn () => redirect()->away(space_url('/settings')))->name('settings.oauth.provider');
Route::get('/settings/image-scanning', fn () => redirect()->away(space_url('/settings')))->name('settings.image-scanning');
Route::get('/subscription', fn () => redirect()->away(space_url('/settings')))->name('subscription.show');
Route::get('/subscription/new', fn () => redirect()->away(space_url('/settings')))->name('subscription.index');
Route::get('/profile', fn () => redirect()->away(space_url('/settings')))->name('profile');
Route::get('/profile/appearance', fn () => redirect()->away(space_url('/settings')))->name('profile.appearance');
Route::get('/security/api-tokens', fn () => redirect()->away(space_url('/settings')))->name('security.api-tokens');

Route::get('/sources', fn () => redirect()->away(space_url('/settings')))->name('source.all');
Route::get('/source/github/{github_app_uuid}', fn () => redirect()->away(space_url('/settings')))->name('source.github.show');
Route::get('/source/gitlab/{gitlab_app_uuid}', fn () => redirect()->away(space_url('/settings')))->name('source.gitlab.show');
Route::get('/source/gitea/{gitea_app_uuid}', fn () => redirect()->away(space_url('/settings')))->name('source.gitea.show');

Route::get('/projects', fn () => redirect()->away(space_url('/projects')))->name('project.index');
Route::get('/project/{project_uuid}', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))->name('project.show');
Route::get('/project/{project_uuid}/canvas', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))->name('project.canvas');
Route::get('/project/{project_uuid}/edit', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))->name('project.edit');
Route::get('/project/{project_uuid}/environment/{environment_uuid}', fn () => redirect()->away(space_url('/projects')))->name('project.resource.index');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/new', fn () => redirect()->away(space_url('/deploy')))->name('project.resource.create');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/edit', fn () => redirect()->away(space_url('/projects')))->name('project.environment.edit');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/canvas', fn () => redirect()->away(space_url('/projects')))->name('project.environment.canvas');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/clone', fn () => redirect()->away(space_url('/projects')))->name('project.clone-me');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/application/{application_uuid}{suffix?}', fn (string $project_uuid, string $environment_uuid, string $application_uuid) => redirect()->away(space_url('/applications/'.$application_uuid)))
    ->where('suffix', '.*')
    ->name('project.application.configuration');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/application/{application_uuid}/analytics', fn ($p, $e, $application_uuid) => redirect()->away(space_url('/applications/'.$application_uuid)))->name('project.application.analytics');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/application/{application_uuid}/source', fn ($p, $e, $application_uuid) => redirect()->away(space_url('/applications/'.$application_uuid)))->name('project.application.source');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/application/{application_uuid}/vulnerabilities', fn ($p, $e, $application_uuid) => redirect()->away(space_url('/applications/'.$application_uuid)))->name('project.application.vulnerabilities');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/application/{application_uuid}/vulnerabilities/sbom/{scan_uuid}/{format}', ImageScanSbomController::class)->name('project.application.vulnerabilities.sbom');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/database/{database_uuid}{suffix?}', fn () => redirect()->away(space_url('/databases')))
    ->where('suffix', '.*')
    ->name('project.database.configuration');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/database/{database_uuid}/vulnerabilities', fn () => redirect()->away(space_url('/databases')))->name('project.database.vulnerabilities');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/database/{database_uuid}/vulnerabilities/sbom/{scan_uuid}/{format}', ImageScanSbomController::class)->name('project.database.vulnerabilities.sbom');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/service/{service_uuid}{suffix?}', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))
    ->where('suffix', '.*')
    ->name('project.service.configuration');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/service/{service_uuid}/analytics', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))->name('project.service.analytics');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/service/{service_uuid}/vulnerabilities', fn (string $project_uuid) => redirect()->away(space_url('/projects/'.$project_uuid)))->name('project.service.vulnerabilities');
Route::get('/project/{project_uuid}/environment/{environment_uuid}/service/{service_uuid}/vulnerabilities/sbom/{scan_uuid}/{format}', ImageScanSbomController::class)->name('project.service.vulnerabilities.sbom');

Route::get('/server/{server_uuid}', fn (string $server_uuid) => redirect()->away(space_url('/servers/'.$server_uuid)))->name('server.show');
Route::get('/server/{server_uuid}/resources', fn (string $server_uuid) => redirect()->away(space_url('/servers/'.$server_uuid)))->name('server.resources');
Route::get('/server/{server_uuid}/github-runners', fn (string $server_uuid) => redirect()->away(space_url('/servers/'.$server_uuid)))->name('server.github-runners');
Route::get('/server/{server_uuid}/private-key', fn (string $server_uuid) => redirect()->away(space_url('/servers/'.$server_uuid)))->name('server.private-key');
Route::get('/server/{server_uuid}/registries', fn (string $server_uuid) => redirect()->away(space_url('/servers/'.$server_uuid)))->name('server.registries');

Route::get('/shared-variables', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.index');
Route::get('/shared-variables/team', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.team.index');
Route::get('/shared-variables/team/canvas', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.team.canvas');
Route::get('/shared-variables/projects', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.project.index');
Route::get('/shared-variables/project/{project_uuid}', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.project.show');
Route::get('/shared-variables/project/{project_uuid}/canvas', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.project.canvas');
Route::get('/shared-variables/environments', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.environment.index');
Route::get('/shared-variables/environments/project/{project_uuid}/environment/{environment_uuid}', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.environment.show');
Route::get('/shared-variables/environments/project/{project_uuid}/environment/{environment_uuid}/canvas', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.environment.canvas');
Route::get('/shared-variables/servers', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.server.index');
Route::get('/shared-variables/server/{server_uuid}', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.server.show');
Route::get('/shared-variables/server/{server_uuid}/canvas', fn () => redirect()->away(space_url('/settings')))->name('shared-variables.server.canvas');

Route::get('/team', fn () => redirect()->away(space_url('/team')))->name('team.index');
Route::get('/tags/{tagName?}', fn () => redirect()->away(space_url('/dashboard')))->name('tags.show');
Route::get('/canvas/tags', fn () => redirect()->away(space_url('/dashboard')))->name('tags.canvas');
Route::get('/canvas', fn () => redirect()->away(space_url('/deploy')))->name('deploy-canvas');

// Old UI and unknown paths go to Space in the browser; API clients get a JSON 404.
Route::any('/{any}', function () {
    if (! request()->expectsJson() && ! request()->ajax()) {
        return redirect()->away(space_url('/'));
    }

    return response()->json(['message' => 'Not found.'], 404);
})->where('any', '.*');
