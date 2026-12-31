<?php

namespace App\Support;

use App\Models\Application;
use App\Models\Environment;
use App\Models\GithubApp;
use App\Models\PrivateKey;
use App\Models\Project;
use App\Models\Server;
use App\Models\User;
use Illuminate\Support\Facades\Log;
use RuntimeException;
use Throwable;

/**
 * Creates Space applications on the managed platform server. Private GitHub
 * repositories get a per-repository deploy key from the user's own GitHub token.
 */
final class SpaceDeployer
{
    /**
     * @return array{application: Application, private: bool, full_name: string, branch: string, build_pack: string}
     */
    public static function createApplication(
        User $user,
        Project $project,
        string $owner,
        string $repo,
        string $branch,
        string $buildPack,
        string $name,
        ?string $token,
        ?bool $private = null,
        array $settings = [],
        ?string $serverUuid = null,
    ): array {
        $fullName = $owner.'/'.$repo;
        $server = self::selectedServer($project, $serverUuid, $user);

        if ($private === null) {
            $private = false;
            if (filled($token)) {
                try {
                    $info = SpaceGithub::repository($token, $owner, $repo);
                    $private = (bool) ($info['private'] ?? false);
                } catch (RuntimeException) {
                    // Let the build report an unreachable public repository.
                }
            }
        }

        if ($private && blank($token)) {
            throw new RuntimeException('Connect GitHub again to deploy a private repository.');
        }

        $environment = $project->environments()->where('name', 'production')->first()
            ?? $project->environments()->first();
        if (! $environment instanceof Environment) {
            $environment = $project->environments()->create(['name' => 'production']);
        }

        $destination = $server->destinations()->first();
        if (! $destination) {
            throw new RuntimeException('Space could not find a deployment destination. Try again in a moment.');
        }

        $application = new Application;
        $application->name = $name;
        $application->description = 'Deployed from Space';
        $application->git_repository = $fullName;
        $application->git_branch = $branch ?: 'main';
        $application->build_pack = $buildPack ?: 'railpack';
        $defaultPort = match ($application->build_pack) {
            'static', 'dockercompose', 'android' => '80',
            default => '3000',
        };
        $application->ports_exposes = (string) ($settings['ports_exposes'] ?? $defaultPort);
        $application->environment_id = $environment->id;
        $application->destination_id = $destination->id;
        $application->destination_type = $destination->getMorphClass();
        $application->space_owner_id = $user->id;

        foreach ([
            'base_directory',
            'install_command',
            'build_command',
            'start_command',
            'publish_directory',
            'dockerfile_location',
            'docker_compose_location',
            'health_check_path',
            'watch_paths',
        ] as $field) {
            if (array_key_exists($field, $settings) && $settings[$field] !== null && $settings[$field] !== '') {
                $application->{$field} = $settings[$field];
            }
        }

        if (filled($settings['description'] ?? null)) {
            $application->description = $settings['description'];
        }

        if ($private) {
            $keyPair = generateSSHKey('ed25519');
            $key = PrivateKey::query()->create([
                'name' => 'Space deploy key '.$name.' '.$fullName,
                'description' => 'Created by Space for '.$fullName,
                'private_key' => $keyPair['private'],
                'is_git_related' => true,
                'team_id' => $project->team_id,
            ]);
            SpaceGithub::addDeployKey((string) $token, $fullName, 'Space deploy key for '.$name, $keyPair['public']);
            $application->private_key_id = $key->id;
        } else {
            $githubApp = GithubApp::query()->find(0);
            $application->source_type = GithubApp::class;
            $application->source_id = $githubApp?->id;
        }

        $application->save();

        if (blank($application->fqdn)) {
            $application->fqdn = generateApplicationUrl(server: $server, application: $application);
            $application->save();
        }

        $application->settings()->update([
            'is_static' => (bool) ($settings['is_static'] ?? $application->build_pack === 'static'),
            'is_auto_deploy_enabled' => true,
            'is_force_https_enabled' => true,
            'is_preview_deployments_enabled' => false,
            // Keep the fast path explicit instead of relying on model defaults:
            // one-commit clones and BuildKit layer reuse make every later push cheaper.
            'is_git_shallow_clone_enabled' => true,
            'disable_build_cache' => false,
        ]);

        if (filled($token)) {
            $secret = (string) $application->manual_webhook_secret_github;
            if ($secret === '') {
                $secret = str()->random(40);
                $application->forceFill(['manual_webhook_secret_github' => $secret])->save();
            }

            try {
                SpaceGithub::ensureRepositoryWebhook((string) $token, $fullName, $secret);
            } catch (Throwable $e) {
                // A GitHub App already delivers push events. For a deploy-key
                // application, keep auto deploy off until the owner creates the hook.
                if (! self::usesGithubApp($application)) {
                    $application->settings()->update(['is_auto_deploy_enabled' => false]);
                }
                Log::warning('Space could not create the GitHub push webhook.', [
                    'application_uuid' => $application->uuid,
                    'repository' => $fullName,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        $application->isConfigurationChanged(true);

        return [
            'application' => $application->fresh(),
            'private' => $private,
            'full_name' => $fullName,
            'branch' => $application->git_branch,
            'build_pack' => $application->build_pack,
        ];
    }

    private static function usesGithubApp(Application $application): bool
    {
        return $application->source_type === GithubApp::class && filled($application->source_id);
    }

    public static function selectedServer(Project $project, ?string $serverUuid, ?User $user = null): Server
    {
        if (blank($serverUuid)) {
            return self::platformServer($project);
        }

        $query = Server::query()->where('uuid', $serverUuid);
        if (SpacePlans::isSpaceAccount($user)) {
            // The server list shows the shared platform server with the customer's
            // team id, while the stored server still belongs to the root team.
            $query->whereIn('team_id', [(int) $project->team_id, 0]);
        } else {
            $query->where('team_id', $project->team_id);
        }

        $server = $query->first();
        if (! $server instanceof Server) {
            throw new RuntimeException('The selected server is not available in this workspace.');
        }

        return $server;
    }

    public static function platformServer(Project $project): Server
    {
        $server = Server::query()->find(0) ?? Server::query()->where('team_id', 0)->first();
        if (! $server) {
            $server = Server::query()->where('team_id', $project->team_id)->first();
        }
        if (! $server) {
            throw new RuntimeException('No server is available right now. Try again in a moment.');
        }

        return $server;
    }
}
