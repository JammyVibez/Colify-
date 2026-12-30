<?php

namespace App\Support;

use App\Models\Application;
use App\Models\SpaceSpeedAudit;
use App\Rules\SafeWebhookUrl;
use GuzzleHttp\TransferStats;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use InvalidArgumentException;
use Throwable;

/**
 * Server-side performance audit for a deployed application. It measures the
 * response from Space to the public domain: DNS, connect, TLS, TTFB, transfer,
 * size, compression, and cache headers. It does not run a headless browser.
 */
final class SpaceSpeedInsights
{
    public static function run(Application $application, int $teamId, ?string $url = null): SpaceSpeedAudit
    {
        $target = self::target($application, $url);
        $stats = [];
        $started = microtime(true);
        $response = null;
        $error = null;

        try {
            $response = Http::withOptions([
                'on_stats' => function (TransferStats $transfer) use (&$stats): void {
                    $stats = $transfer->getHandlerStats();
                },
                'allow_redirects' => ['max' => 5, 'track_redirects' => true],
                'on_redirect' => function ($request, $response, $uri): void {
                    if (! self::isSafeUrl((string) $uri)) {
                        throw new \RuntimeException('Unsafe redirect.');
                    }
                },
            ])
                ->withHeaders([
                    'User-Agent' => 'Space-Speed-Insights/1.0',
                    'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                    'Accept-Encoding' => 'gzip, deflate, br',
                ])
                ->timeout(20)
                ->get($target);
        } catch (Throwable) {
            $error = 'Space could not reach this domain.';
        }

        $elapsedMs = max(1, (int) round((microtime(true) - $started) * 1000));
        $statusCode = $response?->status();
        $size = isset($stats['size_download']) ? (int) $stats['size_download'] : ($response ? strlen($response->body()) : null);
        $metrics = self::metrics($stats, $elapsedMs, $size, $statusCode, $target, $response?->headers() ?? []);
        $score = self::score($metrics);
        $grade = self::grade($score);

        return SpaceSpeedAudit::query()->create([
            'team_id' => $teamId,
            'application_uuid' => $application->uuid,
            'url' => $target,
            'region' => (string) config('space.speed_region', 'global'),
            'status_code' => $statusCode,
            'score' => $score,
            'grade' => $grade,
            'ttfb_ms' => $metrics['ttfb_ms'],
            'total_ms' => $metrics['total_ms'],
            'dns_ms' => $metrics['dns_ms'],
            'connect_ms' => $metrics['connect_ms'],
            'tls_ms' => $metrics['tls_ms'],
            'size_bytes' => $metrics['size_bytes'],
            'download_kbps' => $metrics['download_kbps'],
            'http_version' => $metrics['http_version'],
            'content_type' => $metrics['content_type'],
            'cache_control' => $metrics['cache_control'],
            'content_encoding' => $metrics['content_encoding'],
            'server' => $metrics['server'],
            'error' => $error,
            'metrics' => $metrics,
        ]);
    }

    public static function target(Application $application, ?string $url = null): string
    {
        $domains = SpaceDomains::normalizeDomains($application->fqdn);
        $urls = array_map(fn (string $domain): string => SpaceDomains::urlForDomain($domain), $domains);
        $target = trim((string) ($url ?: ($urls[0] ?? '')));

        if ($target === '') {
            throw new InvalidArgumentException('Add a domain to this application before running a speed audit.');
        }

        if (! str_contains($target, '://')) {
            $target = 'https://'.$target;
        }

        $host = parse_url($target, PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            throw new InvalidArgumentException('The audit URL is not valid.');
        }

        $allowedHosts = collect($urls)
            ->map(fn (string $candidate): ?string => parse_url($candidate, PHP_URL_HOST))
            ->filter(fn ($candidate): bool => is_string($candidate) && $candidate !== '')
            ->map(fn (string $candidate): string => strtolower($candidate));

        if (! $allowedHosts->contains(strtolower($host))) {
            throw new InvalidArgumentException('The audit URL is not one of this application\'s domains.');
        }

        $validator = Validator::make(['url' => $target], ['url' => [new SafeWebhookUrl]]);
        if ($validator->fails()) {
            throw new InvalidArgumentException((string) $validator->errors()->first('url'));
        }

        return $target;
    }

    /**
     * @param  array<string, mixed>  $stats
     * @param  array<string, array<int, string>>  $headers
     * @return array<string, mixed>
     */
    private static function metrics(array $stats, int $elapsedMs, ?int $size, ?int $statusCode, string $target, array $headers): array
    {
        $header = function (string $name) use ($headers): ?string {
            $value = null;
            foreach ($headers as $key => $candidate) {
                if (strcasecmp((string) $key, $name) === 0) {
                    $value = $candidate;
                    break;
                }
            }
            if (is_array($value)) {
                $value = $value[0] ?? null;
            }

            return is_string($value) && $value !== '' ? $value : null;
        };

        $ttfb = isset($stats['starttransfer_time']) ? (int) round((float) $stats['starttransfer_time'] * 1000) : $elapsedMs;
        $total = isset($stats['total_time']) ? (int) round((float) $stats['total_time'] * 1000) : $elapsedMs;
        $dns = isset($stats['namelookup_time']) ? (int) round((float) $stats['namelookup_time'] * 1000) : 0;
        $connect = isset($stats['connect_time']) ? (int) round((float) $stats['connect_time'] * 1000) : 0;
        $appConnect = isset($stats['appconnect_time']) ? (int) round((float) $stats['appconnect_time'] * 1000) : 0;
        $tls = max(0, $appConnect - $connect);
        $downloadKbps = isset($stats['speed_download'])
            ? (int) round(((float) $stats['speed_download']) / 1024)
            : ($size !== null ? (int) round(($size / 1024) / max(0.001, $total / 1000)) : null);

        return [
            'status_code' => $statusCode,
            'https' => str_starts_with(strtolower($target), 'https://'),
            'ttfb_ms' => max(0, $ttfb),
            'total_ms' => max(0, $total),
            'dns_ms' => max(0, $dns),
            'connect_ms' => max(0, $connect),
            'tls_ms' => $tls,
            'size_bytes' => $size,
            'download_kbps' => $downloadKbps,
            'http_version' => self::httpVersion($stats['http_version'] ?? null),
            'content_type' => $header('content-type'),
            'cache_control' => $header('cache-control'),
            'content_encoding' => $header('content-encoding'),
            'server' => $header('server'),
            'redirect_count' => isset($stats['redirect_count']) ? (int) $stats['redirect_count'] : 0,
        ];
    }

    /**
     * @param  array<string, mixed>  $metrics
     */
    private static function score(array $metrics): int
    {
        $score = 100;
        $statusCode = $metrics['status_code'];

        if ($statusCode === null) {
            return 0;
        }

        $score -= match (true) {
            $statusCode >= 500 => 55,
            $statusCode >= 400 => 20,
            default => 0,
        };

        $score -= match (true) {
            $metrics['ttfb_ms'] <= 200 => 0,
            $metrics['ttfb_ms'] <= 500 => 5,
            $metrics['ttfb_ms'] <= 1000 => 15,
            $metrics['ttfb_ms'] <= 2000 => 30,
            default => 45,
        };

        $score -= match (true) {
            $metrics['total_ms'] <= 500 => 0,
            $metrics['total_ms'] <= 1000 => 5,
            $metrics['total_ms'] <= 2000 => 10,
            $metrics['total_ms'] <= 4000 => 20,
            default => 30,
        };

        $size = (int) ($metrics['size_bytes'] ?? 0);
        $score -= match (true) {
            $size <= 500_000 => 0,
            $size <= 2_000_000 => 5,
            $size <= 5_000_000 => 15,
            default => 25,
        };

        if (! $metrics['https']) {
            $score -= 10;
        }
        if (blank($metrics['cache_control'])) {
            $score -= 5;
        }
        if (blank($metrics['content_encoding']) && $size > 100_000) {
            $score -= 5;
        }

        return max(0, min(100, $score));
    }

    private static function grade(int $score): string
    {
        return match (true) {
            $score >= 90 => 'A',
            $score >= 80 => 'B',
            $score >= 70 => 'C',
            $score >= 60 => 'D',
            default => 'F',
        };
    }

    private static function httpVersion(mixed $value): string
    {
        $version = trim((string) $value);

        return match (true) {
            $version === '' => 'HTTP/1.1',
            str_starts_with($version, '3') => 'HTTP/3',
            str_starts_with($version, '2') => 'HTTP/2',
            default => 'HTTP/'.$version,
        };
    }

    private static function isSafeUrl(string $url): bool
    {
        return Validator::make(['url' => $url], ['url' => [new SafeWebhookUrl]])->passes();
    }

    /**
     * @return array<int, string>
     */
    public static function recommendations(SpaceSpeedAudit $audit): array
    {
        $tips = [];

        if (filled($audit->error)) {
            $tips[] = 'Space could not reach the domain. Check the deployment, DNS, and firewall.';
        }
        if ($audit->status_code !== null && $audit->status_code >= 500) {
            $tips[] = 'The origin returned a server error. Check the application logs before optimizing assets.';
        }
        if ($audit->status_code !== null && $audit->status_code >= 400 && $audit->status_code < 500) {
            $tips[] = 'The origin rejected the request. Make sure the root path is publicly reachable.';
        }
        if (($audit->ttfb_ms ?? 0) > 800) {
            $tips[] = 'Time to first byte is high. Cache the response at the proxy or move work out of the request path.';
        }
        if (($audit->total_ms ?? 0) > 2500) {
            $tips[] = 'The full response is slow. Reduce server work, stream the response, or add a CDN.';
        }
        if (($audit->size_bytes ?? 0) > 2_000_000) {
            $tips[] = 'The HTML document is large. Compress it and move large inline data out of the document.';
        }
        if (! str_starts_with(strtolower((string) $audit->url), 'https://')) {
            $tips[] = 'Serve this domain over HTTPS. Space can issue a certificate from the server proxy.';
        }
        if (blank($audit->cache_control)) {
            $tips[] = 'Add a Cache-Control header so browsers and the proxy can reuse static responses.';
        }
        if (blank($audit->content_encoding) && ($audit->size_bytes ?? 0) > 100_000) {
            $tips[] = 'Enable Brotli or gzip compression for text responses.';
        }
        if ($tips === []) {
            $tips[] = 'No obvious server-side bottleneck. Keep an eye on the history after each deploy.';
        }

        return $tips;
    }
}
