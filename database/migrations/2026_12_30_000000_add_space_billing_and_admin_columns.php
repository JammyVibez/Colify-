<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'space_plan')) {
                $table->string('space_plan')->nullable();
            }
            if (! Schema::hasColumn('users', 'space_suspended_at')) {
                $table->timestamp('space_suspended_at')->nullable();
            }
        });

        Schema::table('applications', function (Blueprint $table) {
            if (! Schema::hasColumn('applications', 'space_owner_id')) {
                $table->unsignedBigInteger('space_owner_id')->nullable()->index();
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            if (! Schema::hasColumn('projects', 'space_owner_id')) {
                $table->unsignedBigInteger('space_owner_id')->nullable()->index();
            }
        });
    }

    public function down(): void
    {
        Schema::table('applications', function (Blueprint $table) {
            if (Schema::hasColumn('applications', 'space_owner_id')) {
                $table->dropColumn('space_owner_id');
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            if (Schema::hasColumn('projects', 'space_owner_id')) {
                $table->dropColumn('space_owner_id');
            }
        });

        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'space_plan')) {
                $table->dropColumn('space_plan');
            }
            if (Schema::hasColumn('users', 'space_suspended_at')) {
                $table->dropColumn('space_suspended_at');
            }
        });
    }
};
