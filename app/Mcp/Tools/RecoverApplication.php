<?php

namespace App\Mcp\Tools;

use Laravel\Mcp\Server\Tools\Annotations\IsDestructive;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly(false)]
#[IsDestructive]
class RecoverApplication extends RestActionTool
{
    protected string $name = 'recover_application';

    protected string $description = 'Queue a recovery of the latest previous release of an application, without rebuilding. Requires deploy ability and confirm=true.';

    protected function actions(): array
    {
        return [
            'recover' => ['method' => 'POST', 'path' => 'space/ops/applications/{uuid}/recover', 'ability' => 'deploy', 'confirm' => true, 'description' => 'recover the latest previous release'],
        ];
    }

    protected function pathParams(): array
    {
        return [
            'uuid' => 'Application UUID.',
        ];
    }
}
