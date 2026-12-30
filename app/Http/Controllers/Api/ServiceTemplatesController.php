<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class ServiceTemplatesController extends Controller
{
    /**
     * @return array<string, array<string, mixed>>
     */
    private function templates(): array
    {
        return Cache::remember('space.service-templates', now()->addHour(), function (): array {
            $path = base_path('templates/service-templates-latest.json');
            if (! is_file($path)) {
                return [];
            }

            $decoded = json_decode((string) file_get_contents($path), true);

            return is_array($decoded) ? $decoded : [];
        });
    }

    public function index(Request $request): JsonResponse
    {
        $templates = $this->templates();
        $query = trim((string) $request->query('q', ''));
        $category = trim((string) $request->query('category', ''));

        $rows = collect($templates)->map(function (array $template, string $id): array {
            $logos = service_logo_urls($template['logo'] ?? null);

            return [
                'id' => $id,
                'name' => $template['name'] ?? $id,
                'slogan' => $template['slogan'] ?? null,
                'category' => $template['category'] ?? 'other',
                'tags' => array_values((array) ($template['tags'] ?? [])),
                'logo' => $logos['logo'],
                'logo_url' => $logos['logo_cdn_url'],
                'documentation' => $template['documentation'] ?? null,
                'minversion' => $template['minversion'] ?? null,
                'updated_at' => $template['template_last_updated_at'] ?? null,
            ];
        });

        if ($query !== '') {
            $needle = mb_strtolower($query);
            $rows = $rows->filter(function (array $row) use ($needle): bool {
                return str_contains(mb_strtolower($row['name'].' '.($row['slogan'] ?? '').' '.implode(' ', $row['tags'])), $needle);
            });
        }

        if ($category !== '' && $category !== 'all') {
            $rows = $rows->where('category', $category);
        }

        $categories = collect($templates)
            ->map(fn (array $template) => $template['category'] ?? 'other')
            ->filter()
            ->countBy()
            ->sortDesc();

        $perPage = min(max((int) $request->query('per_page', 48), 1), 96);
        $page = max((int) $request->query('page', 1), 1);
        $total = $rows->count();
        $data = $rows->sortBy('name')->values()->slice(($page - 1) * $perPage, $perPage)->values();

        return response()->json([
            'data' => $data,
            'categories' => $categories->map(fn (int $count, string $id) => ['id' => $id, 'count' => $count])->values(),
            'total' => $total,
            'page' => $page,
            'per_page' => $perPage,
        ]);
    }

    public function show(string $id): JsonResponse
    {
        $templates = $this->templates();
        $template = $templates[$id] ?? null;

        if (! is_array($template)) {
            return response()->json(['message' => 'Template not found.'], 404);
        }

        $compose = $template['compose'] ?? null;
        $decodedCompose = is_string($compose) ? base64_decode($compose, true) : null;
        $envs = $template['envs'] ?? null;
        $logos = service_logo_urls($template['logo'] ?? null);

        return response()->json([
            'id' => $id,
            'name' => $template['name'] ?? $id,
            'slogan' => $template['slogan'] ?? null,
            'category' => $template['category'] ?? 'other',
            'tags' => array_values((array) ($template['tags'] ?? [])),
            'logo' => $logos['logo'],
            'logo_url' => $logos['logo_cdn_url'],
            'documentation' => $template['documentation'] ?? null,
            'minversion' => $template['minversion'] ?? null,
            'updated_at' => $template['template_last_updated_at'] ?? null,
            'compose' => is_string($decodedCompose) ? $decodedCompose : null,
            'envs' => is_string($envs) ? base64_decode($envs, true) : null,
            'port' => $template['port'] ?? null,
        ]);
    }
}
