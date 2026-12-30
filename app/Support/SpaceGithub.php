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
            in_array('index.html', $names, true) && ! in_array('package.json', $names, true) => 'static',
            default => 'railpack',
        };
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
