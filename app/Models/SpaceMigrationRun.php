<?php

namespace App\Models;

class SpaceMigrationRun extends BaseModel
{
    protected $fillable = [
        'uuid',
        'team_id',
        'provider',
        'source_url',
        'status',
        'plan',
        'application_uuid',
        'error',
    ];

    protected $casts = [
        'plan' => 'array',
    ];
}
