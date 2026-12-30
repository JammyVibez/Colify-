<?php

namespace App\Support;

use App\Models\Application;
use App\Rules\SafeWebhookUrl;
use Closure;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Validator;
use Throwable;

/**
 * DNS, HTTPS, and routing checks for the domains attached to a Space application.
 * Checks are cached briefly so a page load does not probe the same host twice.
 */
final class SpaceDomains
{
    /** @var (Closure(string): array<int, string>)|null */
    private static ?Closure $resolver = null;

    /**
     * Replace DNS lookups in tests. Pass null to restore the system resolver.
     *
     * @param  (Closure(string): array<int, string>)|null  $resolver
     */
    public static function resolveHostsUsing(?Closure $resolver): void
    {
        self::$resolver = $resolver;
    }

    /**
     * @return array<int, string>
     */
    public static function normalizeDomains(?string $fqdn): array
    {
        if (blank($fqdn)) {
            return [];
        }

        return collect(explode(',', $fqdn))
            ->map(fn (string $domain): string => trim($domain))
            ->filter()
            ->unique()
            ->values()
            ->all();
    }

    public static function hostFromDomain(?string $domain): ?string
    {
        if (blank($domain)) {
            return null;
        }

        $value = trim((string) $domain);
        $url = str_contains($value, '://') ? $value : 'https://'.$value;
        $host = parse_url($url, PHP_URL_HOST);

        if (! is_string($host) || $host === '') {
            return null;
        }

        return strtolower(rtrim($host, '.'));
    }

    public static function urlForDomain(string $domain): string
    {
        $value = trim($domain);
        if (str_contains($value, '://')) {
            return $value;
        }

        return 'https://'.$value;
    }

    public static function expectedIp(Application $application): ?string
    {
        $server = $application->destination?->server;
        $ip = $server?->ip;

        if (is_string($ip) && filter_var($ip, FILTER_VALIDATE_IP)) {
            return $ip;
        }

        if ($server?->id !== 0) {
            return null;
        }

        $host = parse_url((string) config('app.url'), PHP_URL_HOST);
        if (! is_string($host) || $host === '') {
            return null;
        }

        $resolved = gethostbyname($host);

        return filter_var($resolved, FILTER_VALIDATE_IP) ? $resolved : null;
    }

    /**
     * @return array{
     *     application: array{uuid: string, name: string, fqdn: ?string, is_compose: bool},
     *     expected_ip: ?string,
     *     domains: array<int, array<string, mixed>>,
     *     summary: array{total: int, live: int, pending: int, action_required: int}
     * }
     */
    public static function overview(Application $application, bool $verify = true): array
    {
        $expectedIp = self::expectedIp($application);
        $domains = self::normalizeDomains($application->fqdn);
        $rows = [];

        foreach ($domains as $index => $domain) {
            $row = self::check($application, $domain, $verify);
            $row['is_primary'] = $index === 0;
            $rows[] = $row;
        }

        return [
            'application' => [
                'uuid' => $application->uuid,
                'name' => $application->name,
                'fqdn' => $application->fqdn,
                'is_compose' => $application->build_pack === 'dockercompose',
            ],
            'expected_ip' => $expectedIp,
            'domains' => $rows,
            'summary' => [
                'total' => count($rows),
                'live' => count(array_filter($rows, fn (array $row): bool => $row['overall'] === 'live')),
                'pending' => count(array_filter($rows, fn (array $row): bool => in_array($row['overall'], ['pending', 'unchecked'], true))),
                'action_required' => count(array_filter($rows, fn (array $row): bool => in_array($row['overall'], ['action_required', 'error'], true))),
            ],
        ];
    }

    public static function forget(Application $application, string $domain): void
    {
        $host = self::hostFromDomain($domain);
        if ($host === null) {
            return;
        }

        $expectedIp = self::expectedIp($application);
        Cache::forget('space:domain-check:'.$application->uuid.':'.$host.':'.$expectedIp.':live');
        Cache::forget('space:domain-check:'.$application->uuid.':'.$host.':'.$expectedIp.':cached');
    }

    /**
     * @return array<string, mixed>
     */
    public static function check(Application $application, string $domain, bool $verify = true): array
    {
        $host = self::hostFromDomain($domain);
        if ($host === null) {
            return [
                'domain' => $domain,
                'url' => null,
                'host' => null,
                'kind' => 'custom',
                'dns' => ['status' => 'unknown', 'message' => 'This domain is not a valid hostname.', 'resolved_ips' => [], 'expected_ip' => null, 'cname' => null],
                'http' => ['status' => 'unchecked', 'status_code' => null, 'https' => false, 'response_ms' => null, 'final_url' => null, 'error' => null],
                'records' => [],
                'overall' => 'action_required',
                'is_primary' => false,
            ];
        }

        $expectedIp = self::expectedIp($application);
        $kind = self::isGenerated($host, $expectedIp) ? 'generated' : 'custom';
        $cacheKey = 'space:domain-check:'.$application->uuid.':'.$host.':'.$expectedIp.':'.($verify ? 'live' : 'cached');

        if (! $verify) {
            $cached = Cache::get($cacheKey);
            if (is_array($cached)) {
                return $cached;
            }

            return self::row($domain, $host, $kind, $expectedIp, [
                'status' => 'unchecked',
                'message' => 'Run a check to verify DNS and HTTPS.',
                'resolved_ips' => [],
                'expected_ip' => $expectedIp,
                'cname' => null,
            ], [
                'status' => 'unchecked',
                'status_code' => null,
                'https' => false,
                'response_ms' => null,
                'final_url' => null,
                'error' => null,
            ]);
        }

        return Cache::remember($cacheKey, 30, function () use ($domain, $host, $kind, $expectedIp): array {
            $dns = self::dns($host, $expectedIp, $kind);
            $http = in_array($dns['status'], ['valid', 'managed'], true)
                ? self::http($host)
                : ['status' => 'unchecked', 'status_code' => null, 'https' => false, 'response_ms' => null, 'final_url' => null, 'error' => null];
            $row = self::row($domain, $host, $kind, $expectedIp, $dns, $http);
            $row['overall'] = self::overall($dns['status'], $http['status']);

            return $row;
        });
    }

    public static function isGenerated(string $host, ?string $expectedIp): bool
    {
        if (str_ends_with($host, '.sslip.io')) {
            return true;
        }

        if ($expectedIp !== null && str_starts_with($host, str_replace('.', '-', $expectedIp))) {
            return true;
        }

        return false;
    }

    /**
     * @return array{status: string, message: string, resolved_ips: array<int, string>, expected_ip: ?string, cname: ?string}
     */
    private static function dns(string $host, ?string $expectedIp, string $kind): array
    {
        if ($kind === 'generated') {
            return [
                'status' => 'managed',
                'message' => 'Space manages this domain.',
                'resolved_ips' => [],
                'expected_ip' => $expectedIp,
                'cname' => null,
            ];
        }

        $resolved = self::resolve($host);
        $cname = self::cname($host);

        if ($expectedIp === null) {
            return [
                'status' => 'unknown',
                'message' => 'The server has no public IP address to compare against.',
                'resolved_ips' => $resolved,
                'expected_ip' => null,
                'cname' => $cname,
            ];
        }

        if ($resolved === []) {
            return [
                'status' => 'pending',
                'message' => 'No DNS record found yet. Add the records below.',
                'resolved_ips' => [],
                'expected_ip' => $expectedIp,
                'cname' => $cname,
            ];
        }

        foreach ($resolved as $ip) {
            if (self::sameIp($ip, $expectedIp)) {
                return [
                    'status' => 'valid',
                    'message' => 'DNS points to this Space server.',
                    'resolved_ips' => $resolved,
                    'expected_ip' => $expectedIp,
                    'cname' => $cname,
                ];
            }
        }

        return [
            'status' => 'misconfigured',
            'message' => 'This domain points to a different server.',
            'resolved_ips' => $resolved,
            'expected_ip' => $expectedIp,
            'cname' => $cname,
        ];
    }

    /**
     * @return array{status: string, status_code: ?int, https: bool, response_ms: ?int, final_url: ?string, error: ?string}
     */
    private static function http(string $host): array
    {
        if (! self::isSafeUrl('https://'.$host)) {
            return [
                'status' => 'error',
                'status_code' => null,
                'https' => false,
                'response_ms' => null,
                'final_url' => null,
                'error' => 'This domain does not resolve to a public address.',
            ];
        }

        $started = microtime(true);

        try {
            $response = Http::timeout(8)
                ->withHeaders([
                    'User-Agent' => 'Space-Domain-Check/1.0',
                    'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                ])
                ->withOptions([
                    'allow_redirects' => ['max' => 3],
                    'on_redirect' => function ($request, $response, $uri): void {
                        if (! self::isSafeUrl((string) $uri)) {
                            throw new \RuntimeException('Unsafe redirect.');
                        }
                    },
                ])
                ->get('https://'.$host);

            return self::httpRow($response->status(), true, (int) round((microtime(true) - $started) * 1000), $response->effectiveUri(), null);
        } catch (Throwable) {
            // A valid app can still answer over HTTP while HTTPS is not configured.
        }

        $started = microtime(true);

        try {
            $response = Http::timeout(8)
                ->withHeaders(['User-Agent' => 'Space-Domain-Check/1.0'])
                ->withOptions([
                    'allow_redirects' => ['max' => 3],
                    'on_redirect' => function ($request, $response, $uri): void {
                        if (! self::isSafeUrl((string) $uri)) {
                            throw new \RuntimeException('Unsafe redirect.');
                        }
                    },
                ])
                ->get('http://'.$host);

            return self::httpRow($response->status(), false, (int) round((microtime(true) - $started) * 1000), $response->effectiveUri(), null);
        } catch (Throwable) {
            return [
                'status' => 'error',
                'status_code' => null,
                'https' => false,
                'response_ms' => null,
                'final_url' => null,
                'error' => 'Space could not reach this domain.',
            ];
        }
    }

    private static function isSafeUrl(string $url): bool
    {
        return Validator::make(['url' => $url], ['url' => [new SafeWebhookUrl]])->passes();
    }

    /**
     * @return array{status: string, status_code: int, https: bool, response_ms: int, final_url: ?string, error: null}
     */
    private static function httpRow(int $statusCode, bool $https, int $responseMs, ?string $finalUrl, ?string $error): array
    {
        return [
            'status' => match (true) {
                $statusCode < 400 => 'live',
                $statusCode >= 500 => 'error',
                default => 'warning',
            },
            'status_code' => $statusCode,
            'https' => $https,
            'response_ms' => $responseMs,
            'final_url' => $finalUrl,
            'error' => $error,
        ];
    }

    /**
     * @param  array{status: string, message: string, resolved_ips: array<int, string>, expected_ip: ?string, cname: ?string}  $dns
     * @param  array{status: string, status_code: ?int, https: bool, response_ms: ?int, final_url: ?string, error: ?string}  $http
     * @return array<string, mixed>
     */
    private static function row(string $domain, string $host, string $kind, ?string $expectedIp, array $dns, array $http): array
    {
        return [
            'domain' => $domain,
            'url' => self::urlForDomain($domain),
            'host' => $host,
            'kind' => $kind,
            'dns' => $dns,
            'http' => $http,
            'records' => self::records($host, $expectedIp, $kind),
            'overall' => self::overall($dns['status'], $http['status']),
            'is_primary' => false,
        ];
    }

    private static function overall(string $dns, string $http): string
    {
        if ($dns === 'managed') {
            return match ($http) {
                'live' => 'live',
                'warning' => 'warning',
                'error' => 'error',
                default => 'pending',
            };
        }

        if ($dns === 'pending') {
            return 'pending';
        }

        if (in_array($dns, ['misconfigured', 'unknown'], true)) {
            return 'action_required';
        }

        return match ($http) {
            'live' => 'live',
            'warning' => 'warning',
            'error' => 'error',
            default => 'pending',
        };
    }

    /**
     * @return array<int, array{type: string, name: string, value: string, description: string}>
     */
    private static function records(string $host, ?string $expectedIp, string $kind): array
    {
        if ($kind === 'generated' || $expectedIp === null) {
            return [];
        }

        $records = [[
            'type' => 'A',
            'name' => $host,
            'value' => $expectedIp,
            'description' => 'Point this hostname at your Space server.',
        ]];

        if (substr_count($host, '.') === 1 && ! str_starts_with($host, 'www.')) {
            $records[] = [
                'type' => 'CNAME',
                'name' => 'www.'.$host,
                'value' => $host,
                'description' => 'Optional: send www traffic to the apex domain.',
            ];
        }

        return $records;
    }

    /**
     * @return array<int, string>
     */
    private static function resolve(string $host): array
    {
        if (self::$resolver !== null) {
            return array_values(array_unique(array_filter((self::$resolver)($host), 'is_string')));
        }

        $ips = @gethostbynamel($host) ?: [];
        $aaaa = @dns_get_record($host, DNS_AAAA) ?: [];

        foreach ($aaaa as $record) {
            if (isset($record['ipv6']) && is_string($record['ipv6'])) {
                $ips[] = $record['ipv6'];
            }
        }

        return array_values(array_unique($ips));
    }

    private static function cname(string $host): ?string
    {
        if (self::$resolver !== null) {
            return null;
        }

        $records = @dns_get_record($host, DNS_CNAME) ?: [];
        $target = $records[0]['target'] ?? null;

        return is_string($target) ? $target : null;
    }

    private static function sameIp(string $first, string $second): bool
    {
        $firstBinary = @inet_pton($first);
        $secondBinary = @inet_pton($second);

        if ($firstBinary !== false && $secondBinary !== false) {
            return $firstBinary === $secondBinary;
        }

        return $first === $second;
    }
}
