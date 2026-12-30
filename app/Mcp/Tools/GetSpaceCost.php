<?php

namespace App\Mcp\Tools;

use App\Mcp\Concerns\BuildsResponse;
use App\Mcp\Concerns\ResolvesTeam;
use App\Support\SpaceCosts;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Tool;
use Laravel\Mcp\Server\Tools\Annotations\IsReadOnly;

#[IsReadOnly]
class GetSpaceCost extends Tool
{
    use BuildsResponse;
    use ResolvesTeam;

    protected string $name = 'get_space_cost';

    protected string $description = 'Get the estimated monthly cost, line items, forecast, budget, and spend cap of the current Space workspace.';

    public function handle(Request $request): Response
    {
        if ($error = $this->ensureAbility($request, 'read', $this->name)) {
            return $error;
        }

        $teamId = $this->resolveTeamId($request);
        if (is_null($teamId)) {
            return $this->mcpError($request, 'Invalid token.');
        }

        return $this->mcpSuccess($request, $this->respond(SpaceCosts::estimate($request->user(), $teamId)));
    }

    public function schema(JsonSchema $schema): array
    {
        return [];
    }
}
