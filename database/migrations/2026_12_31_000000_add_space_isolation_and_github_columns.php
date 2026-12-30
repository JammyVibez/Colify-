<?php

use App\Models\Team;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'space_github_token')) {
                $table->text('space_github_token')->nullable();
            }
            if (! Schema::hasColumn('users', 'space_github_username')) {
                $table->string('space_github_username')->nullable();
            }
        });

        // Give every existing Space customer their own workspace and move their resources into it.
        $users = DB::table('users')
            ->where('id', '!=', 0)
            ->whereNotNull('space_plan')
            ->get();

        foreach ($users as $user) {
            $teamId = DB::table('team_user')
                ->join('teams', 'teams.id', '=', 'team_user.team_id')
                ->where('team_user.user_id', $user->id)
                ->where('team_user.team_id', '!=', 0)
                ->orderByDesc('teams.personal_team')
                ->orderBy('teams.id')
                ->value('team_user.team_id');

            if ($teamId === null) {
                $team = Team::query()->create([
                    'name' => Team::personalTeamName($user->name),
                    'personal_team' => true,
                    'show_boarding' => false,
                ]);
                $teamId = $team->id;
                DB::table('team_user')->insert([
                    'user_id' => $user->id,
                    'team_id' => $teamId,
                    'role' => 'owner',
                    'created_at' => now(),
                    'updated_at' => now(),
                ]);
            }

            DB::table('team_user')
                ->where('user_id', $user->id)
                ->where('team_id', 0)
                ->delete();

            DB::table('projects')
                ->where('team_id', 0)
                ->where('space_owner_id', $user->id)
                ->update(['team_id' => $teamId]);

            DB::table('users')
                ->where('id', $user->id)
                ->update(['current_team_id' => $teamId]);
        }
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'space_github_token')) {
                $table->dropColumn('space_github_token');
            }
            if (Schema::hasColumn('users', 'space_github_username')) {
                $table->dropColumn('space_github_username');
            }
        });
    }
};
