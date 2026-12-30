<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('space_budgets', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('team_id')->unique();
            $table->unsignedInteger('monthly_budget_cents')->default(0);
            $table->unsignedInteger('spend_cap_cents')->nullable();
            $table->unsignedTinyInteger('alert_percent')->default(80);
            $table->timestamps();
        });

        Schema::create('space_alert_rules', function (Blueprint $table) {
            $table->id();
            $table->string('uuid')->unique();
            $table->unsignedBigInteger('team_id')->index();
            $table->string('name');
            $table->string('type');
            $table->string('target_type')->nullable();
            $table->string('target_uuid')->nullable();
            $table->string('metric')->nullable();
            $table->string('comparator')->nullable();
            $table->decimal('threshold', 12, 2)->nullable();
            $table->unsignedInteger('window_minutes')->default(15);
            $table->json('channels')->nullable();
            $table->string('webhook_url')->nullable();
            $table->boolean('enabled')->default(true);
            $table->timestamp('last_triggered_at')->nullable();
            $table->timestamps();

            $table->index(['team_id', 'enabled']);
        });

        Schema::create('space_alert_events', function (Blueprint $table) {
            $table->id();
            $table->string('uuid')->unique();
            $table->unsignedBigInteger('team_id')->index();
            $table->foreignId('rule_id')->nullable()->constrained('space_alert_rules')->nullOnDelete();
            $table->string('severity')->default('warning');
            $table->string('title');
            $table->text('body')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('acknowledged_at')->nullable();
            $table->timestamps();
        });

        Schema::create('space_migration_runs', function (Blueprint $table) {
            $table->id();
            $table->string('uuid')->unique();
            $table->unsignedBigInteger('team_id')->index();
            $table->string('provider');
            $table->string('source_url');
            $table->string('status')->default('planned');
            $table->json('plan')->nullable();
            $table->string('application_uuid')->nullable();
            $table->text('error')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('space_migration_runs');
        Schema::dropIfExists('space_alert_events');
        Schema::dropIfExists('space_alert_rules');
        Schema::dropIfExists('space_budgets');
    }
};
