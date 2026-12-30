<?php

use App\Support\SpaceGithub;
use Illuminate\Support\Facades\Http;

it('detects a static site that has a package.json but no server entry point', function () {
    Http::fake([
        'api.github.com/repos/acme/static/contents/package.json*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode(json_encode([
                'name' => 'static-site',
                'devDependencies' => ['tailwindcss' => '^3.4.1'],
            ])),
        ]),
        'api.github.com/repos/acme/static/contents*' => Http::response([
            ['name' => 'index.html', 'type' => 'file'],
            ['name' => 'package.json', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/static', 'main');

    expect($detected['suggested_build_pack'])->toBe('static')
        ->and($detected['suggested_port'])->toBe(80)
        ->and($detected['suggested_install_command'])->toBeNull()
        ->and($detected['suggested_build_command'])->toBeNull()
        ->and($detected['suggested_start_command'])->toBeNull();
});

it('uses npm install when a node app has no lockfile', function () {
    Http::fake([
        'api.github.com/repos/acme/node/contents/package.json*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode(json_encode([
                'name' => 'api',
                'dependencies' => ['express' => '^4.19.0'],
                'scripts' => ['start' => 'node server.js'],
            ])),
        ]),
        'api.github.com/repos/acme/node/contents*' => Http::response([
            ['name' => 'package.json', 'type' => 'file'],
            ['name' => 'server.js', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/node', 'main');

    expect($detected['suggested_build_pack'])->toBe('railpack')
        ->and($detected['suggested_install_command'])->toBe('npm install')
        ->and($detected['suggested_port'])->toBe(3000);
});

it('uses npm ci when a node app has a lockfile', function () {
    Http::fake([
        'api.github.com/repos/acme/locked/contents/package.json*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode(json_encode([
                'name' => 'locked',
                'dependencies' => ['next' => '^15.0.0'],
                'scripts' => ['build' => 'next build', 'start' => 'next start'],
            ])),
        ]),
        'api.github.com/repos/acme/locked/contents*' => Http::response([
            ['name' => 'package.json', 'type' => 'file'],
            ['name' => 'package-lock.json', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/locked', 'main');

    expect($detected['suggested_install_command'])->toBe('npm ci')
        ->and($detected['suggested_build_command'])->toBe('npm run build')
        ->and($detected['suggested_start_command'])->toBe('npm run start');
});

it('serves a vite build with vite preview instead of a missing start script', function () {
    Http::fake([
        'api.github.com/repos/acme/vite/contents/package.json*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode(json_encode([
                'name' => 'vite-app',
                'dependencies' => ['vite' => '^5.0.0'],
                'scripts' => ['build' => 'vite build'],
            ])),
        ]),
        'api.github.com/repos/acme/vite/contents*' => Http::response([
            ['name' => 'package.json', 'type' => 'file'],
            ['name' => 'vite.config.ts', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/vite', 'main');

    expect($detected['suggested_start_command'])->toBe('npx --no-install vite preview --host 0.0.0.0 --port 3000')
        ->and($detected['suggested_port'])->toBe(3000);
});

it('leaves the start command empty when a node app has no start script', function () {
    Http::fake([
        'api.github.com/repos/acme/no-start/contents/package.json*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode(json_encode([
                'name' => 'no-start',
                'dependencies' => ['express' => '^4.19.0'],
            ])),
        ]),
        'api.github.com/repos/acme/no-start/contents*' => Http::response([
            ['name' => 'package.json', 'type' => 'file'],
            ['name' => 'server.js', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/no-start', 'main');

    expect($detected['suggested_start_command'])->toBeNull()
        ->and($detected['suggested_install_command'])->toBe('npm install');
});

it('installs a python project from pyproject.toml', function () {
    Http::fake([
        'api.github.com/repos/acme/py/contents*' => Http::response([
            ['name' => 'pyproject.toml', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/py', 'main');

    expect($detected['suggested_install_command'])->toBe('pip install .')
        ->and($detected['suggested_start_command'])->toBeNull()
        ->and($detected['suggested_port'])->toBe(8000);
});

it('detects an Android app from its Gradle project', function () {
    Http::fake([
        'api.github.com/repos/acme/android/contents/app/build.gradle.kts*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode('plugins { id("com.android.application") }'),
        ]),
        'api.github.com/repos/acme/android/contents*' => Http::response([
            ['name' => 'settings.gradle.kts', 'type' => 'file'],
            ['name' => 'build.gradle.kts', 'type' => 'file'],
            ['name' => 'gradlew', 'type' => 'file'],
            ['name' => 'app', 'type' => 'dir'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/android', 'main');

    expect($detected['suggested_build_pack'])->toBe('android')
        ->and($detected['suggested_port'])->toBe(80)
        ->and($detected['suggested_build_command'])->toBe('testDebugUnitTest assembleDebug')
        ->and($detected['has_android'])->toBeTrue();

    expect(SpaceGithub::detectBuildPack('token', 'acme/android', 'main'))->toBe('android');
});

it('keeps a plain Gradle project on Railpack', function () {
    Http::fake([
        'api.github.com/repos/acme/java/contents/build.gradle*' => Http::response([
            'encoding' => 'base64',
            'content' => base64_encode('plugins { id("java") }'),
        ]),
        'api.github.com/repos/acme/java/contents*' => Http::response([
            ['name' => 'settings.gradle', 'type' => 'file'],
            ['name' => 'build.gradle', 'type' => 'file'],
            ['name' => 'gradlew', 'type' => 'file'],
        ]),
    ]);

    $detected = SpaceGithub::detectBuildSettings('token', 'acme/java', 'main');

    expect($detected['suggested_build_pack'])->toBe('railpack')
        ->and($detected['has_android'])->toBeFalse();

    expect(SpaceGithub::detectBuildPack('token', 'acme/java', 'main'))->toBe('railpack');
});
