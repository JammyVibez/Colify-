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
    | GitHub OAuth app
    |--------------------------------------------------------------------------
    |
    | Create a GitHub OAuth app with the callback URL
    | {APP_URL}/api/v1/space/github/oauth/callback. Set the client ID and
    | secret here so Space customers connect GitHub with one click instead of
    | creating a personal access token.
    |
    */

    'github' => [
        'client_id' => env('SPACE_GITHUB_CLIENT_ID'),
        'client_secret' => env('SPACE_GITHUB_CLIENT_SECRET'),
        'redirect_uri' => env('SPACE_GITHUB_REDIRECT_URI'),
        'scopes' => 'read:user repo',
    ],

    /*
    |--------------------------------------------------------------------------
    | Social sign-in providers
    |--------------------------------------------------------------------------
    |
    | Google and Bitbucket OAuth apps for Space sign-in. GitHub reuses the
    | Space GitHub OAuth app above. Each provider needs its own callback URL:
    | {APP_URL}/api/v1/space/auth/oauth/google/callback
    | {APP_URL}/api/v1/space/auth/oauth/bitbucket/callback
    |
    */

    'social' => [
        'google' => [
            'client_id' => env('GOOGLE_CLIENT_ID'),
            'client_secret' => env('GOOGLE_CLIENT_SECRET'),
            'redirect_uri' => env('GOOGLE_REDIRECT_URI'),
        ],
        'bitbucket' => [
            'client_id' => env('BITBUCKET_CLIENT_ID'),
            'client_secret' => env('BITBUCKET_CLIENT_SECRET'),
            'redirect_uri' => env('BITBUCKET_REDIRECT_URI'),
        ],
    ],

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
    | Speed Insights
    |--------------------------------------------------------------------------
    |
    | The region label shown in the Speed Insights UI. Audits run from the
    | Space backend, so this is the location of the origin network.
    |
    */

    'speed_region' => env('SPACE_SPEED_REGION', 'global'),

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
        'domains',
        'speed-insights',
        'databases',
        'servers',
        'deployments',
        'deploy',
        'team',
        'settings',
    ],

];
