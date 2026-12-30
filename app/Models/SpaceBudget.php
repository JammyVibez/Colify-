<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class SpaceBudget extends Model
{
    protected $fillable = [
        'team_id',
        'monthly_budget_cents',
        'spend_cap_cents',
        'alert_percent',
    ];

    protected $casts = [
        'monthly_budget_cents' => 'integer',
        'spend_cap_cents' => 'integer',
        'alert_percent' => 'integer',
    ];
}
