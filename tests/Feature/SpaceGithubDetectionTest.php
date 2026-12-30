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
