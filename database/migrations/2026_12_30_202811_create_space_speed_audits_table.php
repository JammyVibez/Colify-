<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('space_speed_audits', function (Blueprint $table) {
            $table->id();
            $table->string('uuid')->unique();
            $table->unsignedBigInteger('team_id')->index();
            $table->string('application_uuid')->index();
            $table->string('url');
            $table->string('region')->nullable();
            $table->unsignedSmallInteger('status_code')->nullable();
            $table->unsignedTinyInteger('score')->default(0);
            $table->string('grade', 2)->default('F');
            $table->unsignedInteger('ttfb_ms')->nullable();
            $table->unsignedInteger('total_ms')->nullable();
            $table->unsignedInteger('dns_ms')->nullable();
            $table->unsignedInteger('connect_ms')->nullable();
            $table->unsignedInteger('tls_ms')->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->unsignedInteger('download_kbps')->nullable();
            $table->string('http_version', 10)->nullable();
            $table->string('content_type')->nullable();
            $table->string('cache_control')->nullable();
            $table->string('content_encoding')->nullable();
            $table->string('server')->nullable();
            $table->text('error')->nullable();
            $table->json('metrics')->nullable();
            $table->timestamps();

            $table->index(['team_id', 'application_uuid', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('space_speed_audits');
    }
};
