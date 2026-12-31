<?php

namespace App\Support;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Support\Facades\Http;
use RuntimeException;

/**
 * Small GitHub REST client for Space user tokens.
 */
final class SpaceGithub
{
    public const API = 'https://api.github.com';

    public static function client(string $token): PendingRequest
    {
        return Http::withToken($token)
            ->withUserAgent('Space-Hosting')
            ->withHeaders(['Accept' => 'application/vnd.github+json', 'X-GitHub-Api-Version' => '2022-11-28'])
            ->timeout(15);
    }

    /**
     * @return array<string, mixed>
     */
    public static function repository(string $token, string $owner, string $repo): array
    {
        $response = self::client($token)->get(self::API.'/repos/'.$owner.'/'.$repo);
        if ($response->status() === 404) {
            throw new RuntimeException('Repository not found.');
        }
        if ($response->failed()) {
            throw new RuntimeException('GitHub could not read this repository. Try again.');
        }

        return (array) $response->json();
    }

    public static function webhookUrl(): string
    {
        return rtrim((string) config('app.url'), '/').'/webhooks/source/github/events/manual';
    }

    /**
     * Create or update the push webhook that the Space deployment endpoint accepts.
     */
    public static function ensureRepositoryWebhook(string $token, string $fullName, string $secret): void
    {
        $url = self::webhookUrl();
        $client = self::client($token);
        $hooks = $client->get(self::API.'/repos/'.$fullName.'/hooks', ['per_page' => 100]);
        if ($hooks->failed()) {
            throw new RuntimeException('GitHub could not read the repository webhooks.');
        }

        $hook = collect($hooks->json())
            ->first(fn ($candidate) => is_array($candidate)
                && is_string(data_get($candidate, 'config.url'))
                && rtrim((string) data_get($candidate, 'config.url'), '/') === $url);

        $body = [
            'name' => 'web',
            'active' => true,
            'events' => ['push'],
            'config' => [
                'url' => $url,
                'content_type' => 'json',
                'secret' => $secret,
                'insecure_ssl' => '0',
            ],
        ];

        $response = is_array($hook) && isset($hook['id'])
            ? $client->patch(self::API.'/repos/'.$fullName.'/hooks/'.$hook['id'], $body)
            : $client->post(self::API.'/repos/'.$fullName.'/hooks', $body);

        if ($response->failed()) {
            throw new RuntimeException('GitHub could not create the push webhook. Reconnect GitHub with repository access and try again.');
        }
    }

    public static function detectBuildPack(string $token, string $fullName, string $branch): string
    {
        $response = self::client($token)->get(self::API.'/repos/'.$fullName.'/contents', ['ref' => $branch]);
        if ($response->failed() || ! is_array($response->json())) {
            return 'railpack';
        }

        $names = collect($response->json())
            ->map(fn ($entry) => is_array($entry) ? strtolower((string) ($entry['name'] ?? '')) : '')
            ->filter()
            ->all();

        return match (true) {
            in_array('dockerfile', $names, true) => 'dockerfile',
            in_array('docker-compose.yml', $names, true), in_array('docker-compose.yaml', $names, true), in_array('compose.yml', $names, true), in_array('compose.yaml', $names, true) => 'dockercompose',
            self::isAndroidRepository($token, $fullName, $branch, $names) => 'android',
            in_array('index.html', $names, true) && ! in_array('package.json', $names, true) => 'static',
            default => 'railpack',
        };
    }

    /**
     * Read a file or directory from a repository at a branch.
     *
     * @return array<string, mixed>|null
     */
    public static function contents(string $token, string $fullName, string $path, string $ref): ?array
    {
        $url = self::API.'/repos/'.$fullName.'/contents'.($path !== '' ? '/'.ltrim($path, '/') : '');
        $response = self::client($token)->get($url, ['ref' => $ref]);

        if ($response->failed()) {
            return null;
        }

        $json = $response->json();

        return is_array($json) ? $json : null;
    }

    /**
     * Detect framework, package manager, monorepo layout, port, and build commands.
     * It reads the repository root only, so a large monorepo costs a few requests.
     *
     * @return array<string, mixed>
     */
    public static function detectBuildSettings(string $token, string $fullName, string $branch): array
    {
        $root = self::contents($token, $fullName, '', $branch);
        if ($root === null) {
            return self::defaultBuildSettings();
        }

        $entries = collect($root)->filter(fn ($entry) => is_array($entry));
        $names = $entries->map(fn (array $entry) => strtolower((string) ($entry['name'] ?? '')))->filter()->all();
        $directories = $entries->filter(fn (array $entry) => ($entry['type'] ?? null) === 'dir')
            ->map(fn (array $entry) => strtolower((string) ($entry['name'] ?? '')))
            ->filter()
            ->all();

        $package = null;
        if (in_array('package.json', $names, true)) {
            $entry = self::contents($token, $fullName, 'package.json', $branch);
            $text = is_array($entry) ? self::fileText($entry) : null;
            $decoded = $text === null ? null : json_decode($text, true);
            $package = is_array($decoded) ? $decoded : null;
        }

        $composer = null;
        if (in_array('composer.json', $names, true)) {
            $entry = self::contents($token, $fullName, 'composer.json', $branch);
            $text = is_array($entry) ? self::fileText($entry) : null;
            $decoded = $text === null ? null : json_decode($text, true);
            $composer = is_array($decoded) ? $decoded : null;
        }

        $dependencies = [];
        foreach (['dependencies', 'devDependencies', 'peerDependencies'] as $group) {
            if (is_array($package[$group] ?? null)) {
                $dependencies += $package[$group];
            }
        }
        $dependencyNames = array_map('strtolower', array_keys($dependencies));

        $hasDockerfile = in_array('dockerfile', $names, true);
        $hasCompose = (bool) array_intersect(['docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'], $names);
        $hasIndex = in_array('index.html', $names, true);
        $hasAndroid = ! $hasDockerfile && ! $hasCompose && self::isAndroidRepository($token, $fullName, $branch, $names);

        $packageManager = match (true) {
            in_array('pnpm-lock.yaml', $names, true) => 'pnpm',
            in_array('yarn.lock', $names, true) => 'yarn',
            in_array('bun.lockb', $names, true), in_array('bun.lock', $names, true) => 'bun',
            in_array('package-lock.json', $names, true) => 'npm',
            in_array('composer.lock', $names, true) => 'composer',
            default => in_array('package.json', $names, true) ? 'npm' : null,
        };

        $workspaces = [];
        if (is_array($package['workspaces'] ?? null)) {
            $workspaces = array_values(array_filter($package['workspaces'], 'is_string'));
        } elseif (is_array($package['workspaces']['packages'] ?? null)) {
            $workspaces = array_values(array_filter($package['workspaces']['packages'], 'is_string'));
        }

        $monorepo = $workspaces !== []
            || in_array('pnpm-workspace.yaml', $names, true)
            || in_array('turbo.json', $names, true)
            || in_array('nx.json', $names, true)
            || in_array('lerna.json', $names, true)
            || (in_array('apps', $directories, true) && in_array('packages', $directories, true));

        $suggestedRoot = null;
        if ($monorepo && in_array('apps', $directories, true)) {
            $apps = self::contents($token, $fullName, 'apps', $branch);
            $appDirectories = collect(is_array($apps) ? $apps : [])
                ->filter(fn ($entry) => is_array($entry) && ($entry['type'] ?? null) === 'dir')
                ->map(fn (array $entry) => (string) ($entry['name'] ?? ''))
                ->filter()
                ->values();
            if ($appDirectories->count() === 1) {
                $suggestedRoot = 'apps/'.$appDirectories->first();
            }
        }

        [$framework, $label, $port, $install, $build, $start] = self::frameworkFor(
            $dependencyNames,
            $package,
            $composer,
            $names,
            $packageManager,
        );

        $hasStartScript = is_array($package['scripts'] ?? null) && filled($package['scripts']['start'] ?? null);
        $hasStaticFramework = in_array($framework, ['unknown', 'static'], true);
        $staticSiteWithPackage = $hasIndex && ! $hasStartScript && $hasStaticFramework;

        $buildPack = match (true) {
            $hasDockerfile => 'dockerfile',
            $hasCompose => 'dockercompose',
            $hasAndroid => 'android',
            $hasIndex && ! in_array('package.json', $names, true) && ! $composer => 'static',
            $staticSiteWithPackage => 'static',
            default => 'railpack',
        };

        if ($buildPack === 'static') {
            $port = 80;
            $install = null;
            $build = null;
            $start = null;
            $label = 'Static site';
        }

        if ($buildPack === 'android') {
            $framework = 'android';
            $label = 'Android';
            $port = 80;
            $install = null;
            $build = 'testDebugUnitTest assembleDebug';
            $start = null;
        }

        $nodeVersion = null;
        if (is_array($package['engines'] ?? null) && is_string($package['engines']['node'] ?? null)) {
            $nodeVersion = ltrim($package['engines']['node'], '^~>=v');
        }

        return [
            'framework' => $framework,
            'framework_label' => $label,
            'package_manager' => $packageManager,
            'monorepo' => $monorepo,
            'workspaces' => $workspaces,
            'suggested_root_directory' => $suggestedRoot,
            'suggested_build_pack' => $buildPack,
            'suggested_port' => $port,
            'suggested_install_command' => $install,
            'suggested_build_command' => $build,
            'suggested_start_command' => $start,
            'node_version' => $nodeVersion,
            'has_dockerfile' => $hasDockerfile,
            'has_compose' => $hasCompose,
            'has_android' => $hasAndroid,
            'has_package_json' => in_array('package.json', $names, true),
            'has_composer' => $composer !== null,
        ];
    }

    /**
     * Android projects are Gradle projects with an Android plugin, AndroidX,
     * an Android SDK path, or an Android manifest. A plain Gradle project stays
     * on Railpack.
     *
     * @param  list<string>  $names
     */
    private static function isAndroidRepository(string $token, string $fullName, string $branch, array $names): bool
    {
        $hasGradle = (bool) array_intersect(
            ['settings.gradle', 'settings.gradle.kts', 'build.gradle', 'build.gradle.kts', 'gradlew'],
            $names,
        );
        if (! $hasGradle) {
            return false;
        }

        foreach (['gradle.properties', 'local.properties'] as $file) {
            if (! in_array($file, $names, true)) {
                continue;
            }
            $entry = self::contents($token, $fullName, $file, $branch);
            $text = is_array($entry) ? self::fileText($entry) : null;
            if ($text !== null && preg_match('/android\.(?:useAndroidX|enableJetifier)|sdk\.dir/i', $text) === 1) {
                return true;
            }
        }

        foreach ([
            'app/src/main/AndroidManifest.xml',
            'composeApp/src/androidMain/AndroidManifest.xml',
            'app/build.gradle',
            'app/build.gradle.kts',
            'composeApp/build.gradle.kts',
            'build.gradle',
            'build.gradle.kts',
        ] as $path) {
            $entry = self::contents($token, $fullName, $path, $branch);
            if ($entry === null) {
                continue;
            }
            if (str_ends_with($path, 'AndroidManifest.xml')) {
                if (isset($entry['encoding']) || isset($entry['content']) || isset($entry['download_url'])) {
                    return true;
                }

                continue;
            }
            $text = self::fileText($entry);
            if ($text !== null && preg_match('/com\.android|android\s*\{/i', $text) === 1) {
                return true;
            }
        }

        return false;
    }

    /**
     * @return array<string, mixed>
     */
    private static function defaultBuildSettings(): array
    {
        return [
            'framework' => 'unknown',
            'framework_label' => 'Auto detect',
            'package_manager' => null,
            'monorepo' => false,
            'workspaces' => [],
            'suggested_root_directory' => null,
            'suggested_build_pack' => 'railpack',
            'suggested_port' => 3000,
            'suggested_install_command' => null,
            'suggested_build_command' => null,
            'suggested_start_command' => null,
            'node_version' => null,
            'has_dockerfile' => false,
            'has_compose' => false,
            'has_android' => false,
            'has_package_json' => false,
            'has_composer' => false,
        ];
    }

    /**
     * @param  list<string>  $dependencies
     * @param  array<string, mixed>|null  $package
     * @param  array<string, mixed>|null  $composer
     * @param  list<string>  $names
     * @return array{0: string, 1: string, 2: int, 3: string|null, 4: string|null, 5: string|null}
     */
    private static function frameworkFor(array $dependencies, ?array $package, ?array $composer, array $names, ?string $packageManager): array
    {
        $has = fn (string $dependency): bool => in_array($dependency, $dependencies, true);
        $scripts = is_array($package['scripts'] ?? null) ? $package['scripts'] : [];
        $hasScript = fn (string $script): bool => isset($scripts[$script]) && is_string($scripts[$script]) && $scripts[$script] !== '';
        $runner = $packageManager === 'pnpm' ? 'pnpm' : ($packageManager === 'yarn' ? 'yarn' : ($packageManager === 'bun' ? 'bun' : 'npm'));
        $install = match ($packageManager) {
            'pnpm' => 'pnpm install --frozen-lockfile',
            'yarn' => 'yarn install --frozen-lockfile',
            'bun' => 'bun install',
            'npm' => in_array('package-lock.json', $names, true) ? 'npm ci' : 'npm install',
            'composer' => 'composer install --no-dev --optimize-autoloader',
            default => null,
        };

        if ($has('next')) {
            return ['nextjs', 'Next.js', 3000, $install, $hasScript('build') ? $runner.' run build' : null, $hasScript('build') && $hasScript('start') ? $runner.' run start' : null];
        }
        if ($has('nuxt')) {
            return ['nuxt', 'Nuxt', 3000, $install, $hasScript('build') ? $runner.' run build' : null, $hasScript('build') && $hasScript('start') ? $runner.' run start' : null];
        }
        if ($has('@remix-run/react')) {
            return ['remix', 'Remix', 3000, $install, $hasScript('build') ? $runner.' run build' : null, $hasScript('build') && $hasScript('start') ? $runner.' run start' : null];
        }
        if ($has('astro')) {
            $start = $hasScript('build') && $hasScript('start')
                ? $runner.' run start'
                : ($hasScript('build') && $has('@astrojs/node') ? 'node ./dist/server/entry.mjs' : null);

            return ['astro', 'Astro', 4321, $install, $hasScript('build') ? $runner.' run build' : null, $start];
        }
        if ($has('@sveltejs/kit') || $has('svelte')) {
            $start = $hasScript('build') && $has('@sveltejs/adapter-node')
                ? 'node build'
                : ($hasScript('build') && $hasScript('preview') ? $runner.' run preview -- --host 0.0.0.0 --port 3000' : null);

            return ['sveltekit', 'SvelteKit', 3000, $install, $hasScript('build') ? $runner.' run build' : null, $start];
        }
        if ($has('@angular/core')) {
            return ['angular', 'Angular', 4200, $install, $hasScript('build') ? $runner.' run build' : null, null];
        }
        if ($has('vite') || $has('vue')) {
            $build = $hasScript('build') ? $runner.' run build' : null;

            return ['vite', 'Vite', 3000, $install, $build, $build ? 'npx --no-install vite preview --host 0.0.0.0 --port 3000' : null];
        }
        if ($has('@nestjs/core')) {
            return ['nestjs', 'NestJS', 3000, $install, $hasScript('build') ? $runner.' run build' : null, $hasScript('build') && $hasScript('start:prod') ? $runner.' run start:prod' : null];
        }
        if ($has('express') || $has('fastify') || $has('koa')) {
            return ['node', 'Node.js', 3000, $install, null, $hasScript('start') ? $runner.' run start' : null];
        }
        if (($composer !== null && is_array($composer['require'] ?? null) && array_key_exists('laravel/framework', $composer['require']))
            || in_array('artisan', $names, true)) {
            $frontendBuild = null;
            if (in_array('package.json', $names, true) && $hasScript('build')) {
                $frontendInstall = in_array('package-lock.json', $names, true) ? 'npm ci' : 'npm install';
                $frontendBuild = $frontendInstall.' && npm run build';
            }

            return ['laravel', 'Laravel', 8000, 'composer install --no-dev --optimize-autoloader', $frontendBuild, 'php artisan serve --host=0.0.0.0 --port=8000'];
        }
        if (in_array('go.mod', $names, true)) {
            return ['go', 'Go', 8080, 'go mod download', null, null];
        }
        if (in_array('cargo.toml', $names, true)) {
            return ['rust', 'Rust', 8080, null, null, null];
        }
        if (in_array('requirements.txt', $names, true) || in_array('pyproject.toml', $names, true)) {
            $install = in_array('requirements.txt', $names, true)
                ? 'pip install -r requirements.txt'
                : 'pip install .';

            return ['python', 'Python', 8000, $install, null, null];
        }
        if (in_array('index.html', $names, true)) {
            return ['static', 'Static site', 80, null, null, null];
        }

        return ['unknown', 'Auto detect', 3000, $install, null, null];
    }

    /**
     * @param  array<string, mixed>  $entry
     */
    private static function fileText(array $entry): ?string
    {
        if (($entry['encoding'] ?? null) !== 'base64' || ! is_string($entry['content'] ?? null)) {
            return null;
        }

        $decoded = base64_decode(preg_replace('/\s+/', '', $entry['content']) ?? '', true);

        return is_string($decoded) ? $decoded : null;
    }

    public static function addDeployKey(string $token, string $fullName, string $title, string $publicKey): void
    {
        $response = self::client($token)->post(self::API.'/repos/'.$fullName.'/keys', [
            'title' => $title,
            'key' => trim($publicKey),
            'read_only' => true,
        ]);

        if ($response->failed()) {
            $message = (string) ($response->json('message') ?? 'GitHub could not add the deploy key.');
            throw new RuntimeException($message);
        }
    }
}
