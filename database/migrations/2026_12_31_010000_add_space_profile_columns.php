<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'space_bio')) {
                $table->text('space_bio')->nullable();
            }
            if (! Schema::hasColumn('users', 'space_xp')) {
                $table->unsignedInteger('space_xp')->default(0);
            }
            if (! Schema::hasColumn('users', 'space_streak')) {
                $table->unsignedInteger('space_streak')->default(0);
            }
            if (! Schema::hasColumn('users', 'space_last_active_date')) {
                $table->date('space_last_active_date')->nullable();
            }
            if (! Schema::hasColumn('users', 'space_ai_provider')) {
                $table->string('space_ai_provider')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            foreach (['space_bio', 'space_xp', 'space_streak', 'space_last_active_date', 'space_ai_provider'] as $column) {
                if (Schema::hasColumn('users', $column)) {
                    $table->dropColumn($column);
                }
            }
        });
    }
};
