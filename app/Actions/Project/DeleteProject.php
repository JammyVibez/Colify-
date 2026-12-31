<?php

namespace App\Actions\Project;

use App\Jobs\DeleteResourceJob;
use App\Models\Project;

class DeleteProject
{
    /**
     * Delete a project. With resources enabled, every application, database, and
     * service in its environments is queued for remote cleanup first.
     *
     * @return array{applications: int, databases: int, services: int}
     */
    public function handle(Project $project, bool $deleteResources = false, bool $deleteBackups = false): array
    {
        $deleted = [
            'applications' => 0,
            'databases' => 0,
            'services' => 0,
        ];

        if ($deleteResources) {
            foreach ($project->applications()->get() as $application) {
                $application->delete();
                DeleteResourceJob::dispatch(resource: $application, deleteBackups: $deleteBackups);
                $deleted['applications']++;
            }

            foreach ($project->databases() as $database) {
                $database->delete();
                DeleteResourceJob::dispatch(resource: $database, deleteBackups: $deleteBackups);
                $deleted['databases']++;
            }

            foreach ($project->services()->get() as $service) {
                $service->delete();
                DeleteResourceJob::dispatch(resource: $service, deleteBackups: $deleteBackups);
                $deleted['services']++;
            }
        }

        $project->delete();

        return $deleted;
    }
}
