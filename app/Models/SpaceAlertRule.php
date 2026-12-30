<?php

namespace App\Models;

class SpaceAlertRule extends BaseModel
{
    public const TYPES = [
        'deploy_failed',
        'deploy_succeeded',
        'server_offline',
        'metric_threshold',
        'backup_failed',
        'budget_threshold',
    ];

    protected $fillable = [
        'uuid',
        'team_id',
        'name',
        'type',
        'target_type',
        'target_uuid',
        'metric',
        'comparator',
        'threshold',
        'window_minutes',
        'channels',
        'webhook_url',
        'enabled',
        'last_triggered_at',
    ];

    protected $casts = [
        'channels' => 'array',
        'enabled' => 'boolean',
        'threshold' => 'float',
        'window_minutes' => 'integer',
        'last_triggered_at' => 'datetime',
    ];

    public function events()
    {
        return $this->hasMany(SpaceAlertEvent::class, 'rule_id')->latest();
    }
}
