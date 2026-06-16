<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('review_sessions', function (Blueprint $table) {
            $table->boolean('is_live')->default(false)->after('last_reviewed_at');
            $table->timestamp('live_started_at')->nullable()->after('is_live');
            $table->unsignedBigInteger('live_vod_id')->nullable()->after('live_started_at');
            $table->foreign('live_vod_id')->references('id')->on('vods')->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('review_sessions', function (Blueprint $table) {
            $table->dropForeign(['live_vod_id']);
            $table->dropColumn(['is_live', 'live_started_at', 'live_vod_id']);
        });
    }
};
