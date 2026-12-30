<?php

namespace App\Mcp\Tools;

class ScaleSpaceApplication extends RestActionTool
{
    protected string $name = 'scale_space_application';

    protected string $description = 'Set the replica count of an application of the authenticated team. Requires write ability. The next deploy applies it.';

    protected function actions(): array
    {
        return [
            'scale' => ['method' => 'PATCH', 'path' => 'space/ops/applications/{uuid}/scale', 'ability' => 'write', 'description' => 'set replicas (data: replicas, 1-20)'],
        ];
    }

    protected function pathParams(): array
    {
        return [
            'uuid' => 'Application UUID.',
        ];
    }

    protected function dataDescription(): string
    {
        return 'Request body: replicas (integer, 1-20).';
    }
}
