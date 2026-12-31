<?php

namespace App\Support;

/**
 * OAuth providers for Space sign-in. GitHub reuses the existing Space GitHub
 * OAuth app so a single connection can also create the account session.
 */
final class SpaceSocialAuth
{
    public const PROVIDERS = ['google', 'github', 'bitbucket'];

    /**
     * @return array{client_id: string|null, client_secret: string|null, redirect_uri: string, scopes: string}
     */
    public static function credentials(string $provider): array
    {
        if ($provider === 'github') {
            return [
                'client_id' => self::value(config('space.github.client_id')),
                'client_secret' => self::value(config('space.github.client_secret')),
                'redirect_uri' => self::value(config('space.github.redirect_uri'))
                    ?: self::publicUrl('/api/v1/space/github/oauth/callback'),
                'scopes' => 'read:user user:email repo',
            ];
        }

        $config = config('space.social.'.$provider, []);

        return [
            'client_id' => self::value(data_get($config, 'client_id')),
            'client_secret' => self::value(data_get($config, 'client_secret')),
            'redirect_uri' => self::value(data_get($config, 'redirect_uri'))
                ?: self::publicUrl('/api/v1/space/auth/oauth/'.$provider.'/callback'),
            'scopes' => $provider === 'google' ? 'openid email profile' : 'account email',
        ];
    }

    public static function enabled(string $provider): bool
    {
        if (! in_array($provider, self::PROVIDERS, true)) {
            return false;
        }

        $credentials = self::credentials($provider);

        return filled($credentials['client_id']) && filled($credentials['client_secret']);
    }

    /**
     * @return array<string, array{enabled: bool, label: string, start_url: string|null}>
     */
    public static function options(): array
    {
        $labels = [
            'google' => 'Google',
            'github' => 'GitHub',
            'bitbucket' => 'Bitbucket',
        ];

        $options = [];
        foreach (self::PROVIDERS as $provider) {
            $enabled = self::enabled($provider);
            $options[$provider] = [
                'enabled' => $enabled,
                'label' => $labels[$provider],
                'start_url' => $enabled ? self::publicUrl('/api/v1/space/auth/oauth/'.$provider.'/redirect') : null,
            ];
        }

        return $options;
    }

    private static function publicUrl(string $path): string
    {
        $base = rtrim((string) config('app.url'), '/');

        return ($base !== '' ? $base : rtrim(url('/'), '/')).'/'.ltrim($path, '/');
    }

    private static function value(mixed $value): ?string
    {
        return is_string($value) && trim($value) !== '' ? trim($value) : null;
    }
}
