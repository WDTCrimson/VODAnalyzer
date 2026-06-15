<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('players', function (Blueprint $table) {
            $table->text('strengths')->nullable()->after('notes');
            $table->text('weaknesses')->nullable()->after('strengths');
            $table->json('improvement_items')->nullable()->after('weaknesses');
            $table->json('champion_pool')->nullable()->after('improvement_items');
            $table->json('map_pool')->nullable()->after('champion_pool');
            $table->json('coach_notes')->nullable()->after('map_pool');
        });
    }

    public function down(): void
    {
        Schema::table('players', function (Blueprint $table) {
            $table->dropColumn([
                'strengths',
                'weaknesses',
                'improvement_items',
                'champion_pool',
                'map_pool',
                'coach_notes',
            ]);
        });
    }
};
