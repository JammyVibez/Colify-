<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Server;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use RuntimeException;

/**
 * Removes a project and everything it deployed before deleting the project record.
 * Resources are cleaned one at a time so their environment still exists while the
 * remote commands run.
 */
class DeleteProjectJob implements ShouldBeEncrypted, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;

    public int $timeout = 1800;

    public function __construct(
        public int $projectId,
        public bool $deleteBackups = true,
    ) {
        $this->onQueue('high');
    }

    public function handle(): void
    {
        $project = Project::query()->find($this->projectId);
        if (! $project) {
            return;
        }

        $server = null;
        $failures = [];

        foreach ($project->applications()->get() as $application) {
            $server ??= $application->destination?->server;
            $this->deleteResource($application, $failures);
        }

        foreach ($project->databases() as $database) {
            $server ??= $database->destination?->server;
            $this->deleteResource($database, $failures);
        }

        foreach ($project->services()->get() as $service) {
            $server ??= $service->destination?->server;
            $this->deleteResource($service, $failures);
        }

        $project->refresh();
        $remaining = $project->applications()->count()
            + $project->databases()->count()
            + $project->services()->count();

        if ($remaining > 0) {
            throw new RuntimeException("Could not remove {$remaining} resource(s) from project {$project->name}. The project was kept so the cleanup can be retried.");
        }

        $project->delete();

        if ($server instanceof Server) {
            DockerCleanupJob::dispatch($server, true, false, true);
        }

        if ($failures !== []) {
            Log::warning('Project deleted with cleanup warnings.', [
                'project_id' => $this->projectId,
                'failures' => $failures,
            ]);
        }
    }

    /**
     * @param  array<int, string>  $failures
     */
    private function deleteResource(mixed $resource, array &$failures): void
    {
        try {
            (new DeleteResourceJob(
                resource: $resource,
                deleteVolumes: true,
                deleteConnectedNetworks: true,
                deleteConfigurations: true,
                dockerCleanup: true,
                deleteBackups: $this->deleteBackups,
            ))->handle();
        } catch (\Throwable $e) {
            $failures[] = $e->getMessage();
            Log::error('Project resource cleanup failed.', [
                'project_id' => $this->projectId,
                'resource_type' => method_exists($resource, 'type') ? $resource->type() : $resource::class,
                'resource_id' => $resource->id,
                'error' => $e->getMessage(),
            ]);
        }
    }
}
