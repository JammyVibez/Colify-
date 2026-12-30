<?php

namespace App\Models;

class SpaceSpeedAudit extends BaseModel
{
    protected $fillable = [
        'uuid',
        'team_id',
        'application_uuid',
        'url',
        'region',
        'status_code',
        'score',
        'grade',
        'ttfb_ms',
        'total_ms',
        'dns_ms',
        'connect_ms',
        'tls_ms',
        'size_bytes',
        'download_kbps',
        'http_version',
        'content_type',
        'cache_control',
        'content_encoding',
        'server',
        'error',
        'metrics',
    ];

    protected $casts = [
        'status_code' => 'integer',
        'score' => 'integer',
        'ttfb_ms' => 'integer',
        'total_ms' => 'integer',
        'dns_ms' => 'integer',
        'connect_ms' => 'integer',
        'tls_ms' => 'integer',
        'size_bytes' => 'integer',
        'download_kbps' => 'integer',
        'metrics' => 'array',
    ];
}
