<?php

namespace App\Models;

class SpaceAlertEvent extends BaseModel
{
    protected $fillable = [
        'uuid',
        'team_id',
        'rule_id',
        'severity',
        'title',
        'body',
        'metadata',
        'acknowledged_at',
    ];

    protected $casts = [
        'metadata' => 'array',
        'acknowledged_at' => 'datetime',
    ];

    public function rule()
    {
        return $this->belongsTo(SpaceAlertRule::class, 'rule_id');
    }
}
