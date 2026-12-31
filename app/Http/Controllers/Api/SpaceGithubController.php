<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\User;
use App\Support\SpaceDeployer;
use App\Support\SpaceGithub;
use App\Support\SpacePlans;
use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Str;

/**
 * Personal GitHub connection for Space customers. The token stays encrypted and
 * hidden on the user. The API lists repositories, branches, and deploy packs,
 * and creates applications for public and private repositories.
 */
class SpaceGithubController extends Controller
{
    public function show(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'connected' => filled($user->space_github_token),
            'username' => $user->space_github_username,
            'oauth_available' => $this->oauthConfigured(),
            'oauth_redirect_uri' => $this->oauthRedirectUri(),
        ]);
    }

    /**
     * Start the GitHub OAuth app flow. The state is short-lived and tied to the
     * signed-in Space user, so the callback cannot connect a token to another account.
     */
    public function oauthUrl(Request $request): JsonResponse
    {
        if (! $this->oauthConfigured()) {
            return response()->json([
                'message' => 'GitHub OAuth is not configured on this Space instance. Add SPACE_GITHUB_CLIENT_ID and SPACE_GITHUB_CLIENT_SECRET.',
                'code' => 'github_oauth_not_configured',
            ], 503);
        }

        $data = $request->validate([
            'return_to' => ['nullable', 'string', 'max:255'],
        ]);

        $returnTo = $this->safeReturnTo($data['return_to'] ?? null);
        $state = Str::random(48);
        Cache::put('space:github:oauth:'.$state, [
            'user_id' => $request->user()->id,
            'return_to' => $returnTo,
        ], now()->addMinutes(10));

        $query = http_build_query([
            'client_id' => config('space.github.client_id'),
            'redirect_uri' => $this->oauthRedirectUri(),
            'scope' => config('space.github.scopes', 'read:user repo'),
            'state' => $state,
            'allow_signup' => 'true',
        ]);

        return response()->json([
            'url' => 'https://github.com/login/oauth/authorize?'.$query,
            'state' => $state,
        ]);
    }

    public function oauthCallback(Request $request): RedirectResponse
    {
        $state = (string) $request->query('state', '');
        $code = (string) $request->query('code', '');
        $pending = $state !== '' ? Cache::pull('space:github:oauth:'.$state) : null;
        $loginPending = $state !== '' ? Cache::pull('space:social:login:github:'.$state) : null;
        $isLogin = is_array($loginPending) || str_starts_with($state, 'login-');

        if ((! is_array($pending) && ! is_array($loginPending)) || $code === '' || ! $this->oauthConfigured()) {
            return $isLogin
                ? app(SpaceSocialController::class)->socialError('github', 'The GitHub sign-in expired. Try again.', (string) ($loginPending['return_to'] ?? '/login'))
                : $this->oauthResult('error', 'The GitHub connection expired. Try again.');
        }

        $response = Http::asForm()
            ->acceptJson()
            ->timeout(15)
            ->post('https://github.com/login/oauth/access_token', [
                'client_id' => config('space.github.client_id'),
                'client_secret' => config('space.github.client_secret'),
                'code' => $code,
                'redirect_uri' => $this->oauthRedirectUri(),
            ]);

        $token = $response->json('access_token');
        if ($response->failed() || ! is_string($token) || $token === '') {
            return $isLogin
                ? app(SpaceSocialController::class)->socialError('github', $response->json('error_description') ?: 'GitHub rejected the sign-in.', (string) ($loginPending['return_to'] ?? '/login'))
                : $this->oauthResult('error', $response->json('error_description') ?: 'GitHub rejected the connection.');
        }

        $userResponse = $this->github($token)->get(SpaceGithub::API.'/user');
        if ($userResponse->failed()) {
            return $isLogin
                ? app(SpaceSocialController::class)->socialError('github', 'GitHub could not read your profile.', (string) ($loginPending['return_to'] ?? '/login'))
                : $this->oauthResult('error', 'GitHub could not read your profile.');
        }

        if ($isLogin) {
            return app(SpaceSocialController::class)->completeGithubLogin($token, (array) $userResponse->json());
        }

        $user = User::query()->find($pending['user_id'] ?? null);
        if (! $user) {
            return $this->oauthResult('error', 'The Space account no longer exists.');
        }

        $user->forceFill([
            'space_github_token' => $token,
            'space_github_username' => $userResponse->json('login'),
        ])->save();

        return $this->oauthResult('connected', null, (string) ($pending['return_to'] ?? '/settings'));
    }

    public function storeToken(Request $request): JsonResponse
    {
        $data = $request->validate([
            'token' => ['required', 'string', 'min:20', 'max:255'],
        ]);

        $response = $this->github($data['token'])->get(SpaceGithub::API.'/user');
        if ($response->failed()) {
            return response()->json([
                'message' => 'GitHub rejected this token. Create a classic token with repo read access and try again.',
            ], 422);
        }

        $user = $request->user();
        $user->forceFill([
            'space_github_token' => $data['token'],
            'space_github_username' => $response->json('login'),
        ])->save();

        return response()->json([
            'connected' => true,
            'username' => $user->space_github_username,
        ]);
    }

    public function destroy(Request $request): JsonResponse
    {
        $request->user()->forceFill([
            'space_github_token' => null,
            'space_github_username' => null,
        ])->save();

        return response()->json([
            'connected' => false,
            'username' => null,
        ]);
    }

    public function repositories(Request $request): JsonResponse
    {
        $user = $request->user();
        if (blank($user->space_github_token)) {
            return $this->notConnected();
        }

        $response = $this->github($user->space_github_token)
            ->get(SpaceGithub::API.'/user/repos', [
                'per_page' => 100,
                'sort' => 'updated',
                'affiliation' => 'owner,collaborator,organization_member',
            ]);

        if ($response->status() === 401) {
            return response()->json(['message' => 'GitHub rejected the saved token. Connect GitHub again.'], 422);
        }
        if ($response->failed()) {
            return response()->json(['message' => 'GitHub could not list your repositories. Try again.'], 502);
        }

        $repositories = collect($response->json() ?? [])
            ->filter(fn ($repo) => is_array($repo) && filled($repo['full_name'] ?? null))
            ->map(fn (array $repo) => [
                'full_name' => $repo['full_name'],
                'name' => $repo['name'] ?? $repo['full_name'],
                'owner' => data_get($repo, 'owner.login'),
                'private' => (bool) ($repo['private'] ?? false),
                'deployable' => true,
                'default_branch' => $repo['default_branch'] ?? 'main',
                'description' => $repo['description'] ?? null,
                'language' => $repo['language'] ?? null,
                'updated_at' => $repo['updated_at'] ?? null,
                'html_url' => $repo['html_url'] ?? null,
            ])
            ->values();

        return response()->json([
            'username' => $user->space_github_username,
            'repositories' => $repositories,
        ]);
    }

    public function repository(Request $request, string $owner, string $repo): JsonResponse
    {
        $user = $request->user();
        if (blank($user->space_github_token)) {
            return $this->notConnected();
        }

        $fullName = $owner.'/'.$repo;
        $client = $this->github($user->space_github_token);
        $repoResponse = $client->get(SpaceGithub::API.'/repos/'.$fullName);
        if ($repoResponse->status() === 404) {
            return response()->json(['message' => 'Repository not found.'], 404);
        }
        if ($repoResponse->failed()) {
            return response()->json(['message' => 'GitHub could not read this repository. Try again.'], 502);
        }

        $defaultBranch = $repoResponse->json('default_branch') ?? 'main';
        $private = (bool) $repoResponse->json('private');

        $branchesResponse = $client->get(SpaceGithub::API.'/repos/'.$fullName.'/branches', ['per_page' => 100]);
        $branches = collect($branchesResponse->successful() ? ($branchesResponse->json() ?? []) : [])
            ->map(fn ($branch) => is_array($branch) ? ($branch['name'] ?? null) : null)
            ->filter()
            ->values();
        if ($branches->isEmpty()) {
            $branches = collect([$defaultBranch]);
        }

        $detection = SpaceGithub::detectBuildSettings($user->space_github_token, $fullName, $defaultBranch);

        return response()->json([
            'full_name' => $repoResponse->json('full_name') ?? $fullName,
            'name' => $repoResponse->json('name') ?? $repo,
            'private' => $private,
            'deployable' => true,
            'default_branch' => $defaultBranch,
            'branches' => $branches,
            'build_pack' => $detection['suggested_build_pack'] ?? 'railpack',
            'git_repository' => 'https://github.com/'.$fullName,
            'detection' => $detection,
        ]);
    }

    public function pulls(Request $request, string $owner, string $repo): JsonResponse
    {
        $user = $request->user();
        if (blank($user->space_github_token)) {
            return $this->notConnected();
        }

        $fullName = $owner.'/'.$repo;
        $response = $this->github($user->space_github_token)->get(SpaceGithub::API.'/repos/'.$fullName.'/pulls', [
            'state' => 'open',
            'per_page' => 50,
            'sort' => 'updated',
            'direction' => 'desc',
        ]);

        if ($response->failed()) {
            return response()->json(['message' => 'GitHub could not list pull requests for this repository.'], 502);
        }

        $pulls = collect($response->json() ?? [])
            ->filter(fn ($pull) => is_array($pull) && isset($pull['number']))
            ->map(fn (array $pull) => [
                'number' => (int) $pull['number'],
                'title' => $pull['title'] ?? null,
                'state' => $pull['state'] ?? 'open',
                'draft' => (bool) ($pull['draft'] ?? false),
                'html_url' => $pull['html_url'] ?? null,
                'author' => data_get($pull, 'user.login'),
                'author_avatar' => data_get($pull, 'user.avatar_url'),
                'head_ref' => data_get($pull, 'head.ref'),
                'head_sha' => data_get($pull, 'head.sha'),
                'base_ref' => data_get($pull, 'base.ref'),
                'labels' => collect($pull['labels'] ?? [])->map(fn ($label) => is_array($label) ? ($label['name'] ?? null) : null)->filter()->values(),
                'created_at' => $pull['created_at'] ?? null,
                'updated_at' => $pull['updated_at'] ?? null,
            ])
            ->values();

        return response()->json([
            'repository' => $fullName,
            'pulls' => $pulls,
        ]);
    }

    public function deploy(Request $request): JsonResponse
    {
        $data = $request->validate([
            'repo' => ['required', 'string', 'regex:/^[A-Za-z0-9_.-]+\\/[A-Za-z0-9_.-]+$/'],
            'branch' => ['nullable', 'string', 'max:255'],
            'build_pack' => ['nullable', 'string', 'in:railpack,dockerfile,static,dockercompose,android'],
            'name' => ['nullable', 'string', 'max:255'],
            'project_uuid' => ['required', 'string'],
            'environment_name' => ['nullable', 'string', 'max:255'],
            'server_uuid' => ['nullable', 'string'],
            'description' => ['nullable', 'string', 'max:255'],
            'base_directory' => ['nullable', 'string', 'max:255'],
            'ports_exposes' => ['nullable', 'string', 'max:255'],
            'install_command' => ['nullable', 'string', 'max:1000'],
            'build_command' => ['nullable', 'string', 'max:1000'],
            'start_command' => ['nullable', 'string', 'max:1000'],
            'publish_directory' => ['nullable', 'string', 'max:255'],
            'dockerfile_location' => ['nullable', 'string', 'max:255'],
            'docker_compose_location' => ['nullable', 'string', 'max:255'],
            'health_check_path' => ['nullable', 'string', 'max:255'],
            'watch_paths' => ['nullable', 'string', 'max:1000'],
            'is_static' => ['nullable', 'boolean'],
        ]);

        $user = $request->user();
        if (blank($user->space_github_token)) {
            return $this->notConnected();
        }
        if ($limit = SpacePlans::enforce($user, 'applications')) {
            return $limit;
        }

        [$owner, $repo] = explode('/', $data['repo'], 2);
        $teamId = (int) (getTeamIdFromToken() ?? 0);

        $project = Project::query()->where('team_id', $teamId)->where('uuid', $data['project_uuid'])->first();
        if (! $project) {
            return response()->json(['message' => 'Project not found.'], 404);
        }

        try {
            $info = SpaceGithub::repository($user->space_github_token, $owner, $repo);
            $branch = $data['branch'] ?? null ?: ($info['default_branch'] ?? 'main');
            $buildPack = $data['build_pack'] ?? null ?: SpaceGithub::detectBuildPack($user->space_github_token, $owner.'/'.$repo, $branch);
            if ($limit = SpacePlans::enforceBuildPack($user, $buildPack)) {
                return $limit;
            }
            $name = $data['name'] ?? null ?: strtolower($repo);

            $settings = collect($data)->only([
                'description',
                'base_directory',
                'ports_exposes',
                'install_command',
                'build_command',
                'start_command',
                'publish_directory',
                'dockerfile_location',
                'docker_compose_location',
                'health_check_path',
                'watch_paths',
                'is_static',
            ])->filter(fn ($value) => $value !== null && $value !== '')->all();

            if ($buildPack === 'railpack') {
                $detection = SpaceGithub::detectBuildSettings($user->space_github_token, $owner.'/'.$repo, $branch);
                $settings = array_merge([
                    'base_directory' => $detection['suggested_root_directory'] ?? null,
                    'ports_exposes' => isset($detection['suggested_port']) ? (string) $detection['suggested_port'] : null,
                    'install_command' => $detection['suggested_install_command'] ?? null,
                    'build_command' => $detection['suggested_build_command'] ?? null,
                    'start_command' => $detection['suggested_start_command'] ?? null,
                ], $settings);
            }

            $result = SpaceDeployer::createApplication(
                user: $user,
                project: $project,
                owner: $owner,
                repo: $repo,
                branch: $branch,
                buildPack: $buildPack,
                name: $name,
                token: $user->space_github_token,
                private: (bool) ($info['private'] ?? false),
                settings: $settings,
                serverUuid: $data['server_uuid'] ?? null,
            );
        } catch (\Throwable $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        return response()->json([
            'uuid' => $result['application']->uuid,
            'domains' => $result['application']->fqdn,
            'private' => $result['private'],
            'branch' => $result['branch'],
            'build_pack' => $result['build_pack'],
        ], 201);
    }

    private function oauthConfigured(): bool
    {
        return filled(config('space.github.client_id')) && filled(config('space.github.client_secret'));
    }

    private function oauthRedirectUri(): string
    {
        $configured = config('space.github.redirect_uri');
        if (is_string($configured) && trim($configured) !== '') {
            return trim($configured);
        }

        $base = rtrim((string) config('app.url'), '/');

        return ($base !== '' ? $base : rtrim(url('/'), '/')).'/api/v1/space/github/oauth/callback';
    }

    private function safeReturnTo(?string $path): string
    {
        if (! is_string($path) || ! str_starts_with($path, '/') || str_starts_with($path, '//')) {
            return '/settings';
        }

        return $path;
    }

    private function oauthResult(string $status, ?string $message = null, string $returnTo = '/settings'): RedirectResponse
    {
        $query = [
            'github' => $status,
            'return_to' => $this->safeReturnTo($returnTo),
        ];
        if (filled($message)) {
            $query['reason'] = $message;
        }

        return redirect()->away(rtrim((string) config('space.url'), '/').'/github/connected?'.http_build_query($query));
    }

    private function github(string $token): PendingRequest
    {
        return Http::withToken($token)
            ->withUserAgent('Space-Hosting')
            ->withHeaders(['Accept' => 'application/vnd.github+json', 'X-GitHub-Api-Version' => '2022-11-28'])
            ->timeout(15);
    }

    private function notConnected(): JsonResponse
    {
        return response()->json([
            'message' => 'Connect your GitHub account first.',
            'code' => 'github_not_connected',
        ], 422);
    }
}
