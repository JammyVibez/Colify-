<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Space frontend URL
    |--------------------------------------------------------------------------
    |
    | Space is the Next.js frontend for this Coolify backend. The Laravel
    | application now serves the REST API, webhooks, OAuth callbacks, the
    | terminal broker, and downloads. Browser page requests are sent to Space.
    |
    */

    'url' => rtrim((string) env('SPACE_URL', 'http://localhost:3000'), '/'),

    /*
    |--------------------------------------------------------------------------
    | Redirect browser UI requests to Space
    |--------------------------------------------------------------------------
    |
    | When true, GET/HEAD requests for the legacy Blade/Livewire pages answer
    | with a redirect to the Space frontend. Set to false to keep serving the
    | old UI from this instance. API, webhook, OAuth, terminal, and download
    | routes are never redirected.
    |
    */

    'redirect_ui' => (bool) env('SPACE_REDIRECT_UI', true),

    /*
    |--------------------------------------------------------------------------
    | Space UI paths
    |--------------------------------------------------------------------------
    |
    | Only these paths are kept when an old UI URL is redirected to Space.
    | Every other legacy page URL goes to the Space home page, so old links do
    | not land on a 404 in Space.
    |
    */

    'paths' => [
        '',
        'login',
        'register',
        'forgot-password',
        'reset-password',
        'dashboard',
        'projects',
        'applications',
        'databases',
        'servers',
        'deployments',
        'deploy',
        'team',
        'settings',
    ],

];
