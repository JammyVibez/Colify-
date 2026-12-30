<?php

namespace App\Support;

use App\Models\Application;
use App\Models\Project;
use App\Models\User;
use Illuminate\Http\JsonResponse;

/**
 * Plans and limits for Space accounts. A plan belongs to a user and counts the
 * applications and projects that the user created through the Space API.
 */
final class SpacePlans
{
    public const PLANS = [
        'free' => [
            'label' => 'Free',
            'price' => 0,
            'period' => 'month',
            'description' => 'For personal projects and your first deploys.',
            'applications' => 2,
            'projects' => 2,
            'full_stack' => false,
            'android' => false,
            'features' => [
                '2 applications',
                '2 projects',
                'Deploy from Git',
                'Auto-detect popular frameworks',
                'Build and runtime logs',
                'Community support',
            ],
        ],
        'pro' => [
            'label' => 'Pro',
            'price' => 19,
            'period' => 'month',
            'description' => 'For production apps and growing teams.',
            'applications' => 25,
            'projects' => 10,
            'full_stack' => true,
            'android' => true,
            'features' => [
                '25 applications',
                '10 projects',
                'Dockerfile, Compose, Docker image, and Android APK deploys',
                'Any language or runtime',
                'Preview deployments',
                'AI deploy assistant',
                'Priority build queue',
                'Email support',
            ],
        ],
        'enterprise' => [
            'label' => 'Enterprise',
            'price' => null,
            'period' => 'custom',
            'description' => 'Unlimited resources and dedicated support.',
            'applications' => null,
            'projects' => null,
            'full_stack' => true,
            'android' => true,
            'features' => [
                'Unlimited applications',
                'Unlimited projects',
                'Dockerfile, Compose, Docker image, and Android APK deploys',
                'Any language or runtime',
                'AI deploy assistant',
                'Single sign-on',
                'Audit log export',
                'Dedicated support',
            ],
        ],
    ];

    /**
     * @return list<string>
     */
    public static function keys(): array
    {
        return array_keys(self::PLANS);
    }

    /**
     * Whether the user is a self-serve Space customer (not the platform owner).
     */
    public static function isSpaceAccount(?User $user): bool
    {
        return $user !== null && $user->id !== 0 && filled($user->space_plan);
    }

    /**
     * Dockerfile, Docker Compose, and Docker image builds are Pro features.
     */
    public static function allowsFullStack(?User $user): bool
    {
        if ($user === null || ! self::isSpaceAccount($user)) {
            return true;
        }

        $definition = self::PLANS[self::forUser($user)] ?? self::PLANS['free'];

        return (bool) ($definition['full_stack'] ?? false);
    }

    /**
     * Android APK builds are available on Pro and Enterprise plans.
     */
    public static function allowsAndroid(?User $user): bool
    {
        if ($user === null || ! self::isSpaceAccount($user)) {
            return true;
        }

        $definition = self::PLANS[self::forUser($user)] ?? self::PLANS['free'];

        return (bool) ($definition['android'] ?? false);
    }

    public static function enforceBuildPack(?User $user, ?string $buildPack): ?JsonResponse
    {
        if ($buildPack === 'android') {
            return self::enforceAndroid($user);
        }

        return self::enforceFullStack($user, $buildPack);
    }

    public static function enforceFullStack(?User $user, ?string $buildPack): ?JsonResponse
    {
        if ($user === null || ! self::isSpaceAccount($user)) {
            return null;
        }
        if (! in_array($buildPack, ['dockerfile', 'dockercompose', 'dockerimage'], true)) {
            return null;
        }
        if (self::allowsFullStack($user)) {
            return null;
        }

        $message = 'Full-stack deploys with a Dockerfile, Docker Compose, or a Docker image are part of the Pro plan.';

        return response()->json([
            'message' => $message,
            'error' => $message,
            'code' => 'pro_feature',
            'feature' => 'full_stack',
            'plan' => self::forUser($user),
        ], 403);
    }

    public static function enforceAndroid(?User $user): ?JsonResponse
    {
        if ($user === null || ! self::isSpaceAccount($user)) {
            return null;
        }
        if (self::allowsAndroid($user)) {
            return null;
        }

        $message = 'Android APK builds are part of the Pro plan and above.';

        return response()->json([
            'message' => $message,
            'error' => $message,
            'code' => 'pro_feature',
            'feature' => 'android',
            'plan' => self::forUser($user),
        ], 403);
    }

    public static function forUser(?User $user): string
    {
        if ($user === null) {
            return 'free';
        }

        $plan = $user->space_plan;
        if (is_string($plan) && array_key_exists($plan, self::PLANS)) {
            return $plan;
        }

        return $user->canAccessSystemResources() ? 'enterprise' : 'free';
    }

    /**
     * @return array{applications: int|null, projects: int|null}
     */
    public static function limits(string $plan): array
    {
        $definition = self::PLANS[$plan] ?? self::PLANS['free'];

        return [
            'applications' => $definition['applications'],
            'projects' => $definition['projects'],
        ];
    }

    /**
     * @return array{applications: int, projects: int}
     */
    public static function usage(User $user): array
    {
        return [
            'applications' => Application::query()->where('space_owner_id', $user->id)->count(),
            'projects' => Project::query()->where('space_owner_id', $user->id)->count(),
        ];
    }

    /**
     * Check a plan limit before the API creates a resource. Returns a 403
     * response when the account has reached its limit, or null when allowed.
     */
    public static function enforce(?User $user, string $resource): ?JsonResponse
    {
        if ($user === null) {
            return null;
        }

        $plan = self::forUser($user);
        $limit = self::limits($plan)[$resource] ?? null;
        if ($limit === null) {
            return null;
        }

        $used = self::usage($user)[$resource] ?? 0;
        if ($used < $limit) {
            return null;
        }

        $label = self::PLANS[$plan]['label'];
        $noun = $resource === 'applications' ? 'applications' : 'projects';
        $message = "Your {$label} plan includes {$limit} {$noun}. Contact Space support to change your plan.";

        return response()->json([
            'message' => $message,
            'error' => $message,
            'code' => 'plan_limit_reached',
            'plan' => $plan,
            'resource' => $resource,
            'limit' => $limit,
            'used' => $used,
        ], 403);
    }
}
