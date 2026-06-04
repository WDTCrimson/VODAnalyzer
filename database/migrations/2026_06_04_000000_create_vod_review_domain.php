<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('players', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('name');
            $table->string('handle')->nullable();
            $table->string('primary_game')->default('league_of_legends');
            $table->text('notes')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'name']);
        });

        Schema::create('review_sessions', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('player_id')->nullable()->constrained()->nullOnDelete();
            $table->string('title');
            $table->string('game')->default('league_of_legends');
            $table->string('share_token')->unique();
            $table->json('invited_emails')->nullable();
            $table->timestamp('last_reviewed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('review_session_user', function (Blueprint $table) {
            $table->id();
            $table->foreignId('review_session_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('role')->default('viewer');
            $table->timestamps();

            $table->unique(['review_session_id', 'user_id']);
        });

        Schema::create('vods', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->foreignId('player_id')->nullable()->constrained()->nullOnDelete();
            $table->foreignId('review_session_id')->nullable()->constrained()->nullOnDelete();
            $table->string('game')->default('league_of_legends');
            $table->string('title');
            $table->string('source_type');
            $table->string('status')->default('pending');
            $table->text('external_url')->nullable();
            $table->string('external_id')->nullable();
            $table->string('storage_path')->nullable();
            $table->string('thumbnail_path')->nullable();
            $table->string('mime_type')->nullable();
            $table->decimal('duration_seconds', 10, 3)->nullable();
            $table->json('metadata')->nullable();
            $table->timestamp('imported_at')->nullable();
            $table->timestamp('last_reviewed_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'status']);
            $table->index(['user_id', 'source_type']);
        });

        Schema::create('vod_assets', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vod_id')->constrained()->cascadeOnDelete();
            $table->string('kind');
            $table->string('disk')->default('local');
            $table->string('path');
            $table->string('mime_type')->nullable();
            $table->unsignedBigInteger('size_bytes')->nullable();
            $table->json('metadata')->nullable();
            $table->timestamps();

            $table->index(['vod_id', 'kind']);
        });

        Schema::create('timestamps', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vod_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('label');
            $table->text('notes')->nullable();
            $table->decimal('time_seconds', 10, 3);
            $table->json('tags')->nullable();
            $table->string('color')->default('#2563eb');
            $table->timestamps();

            $table->index(['vod_id', 'time_seconds']);
        });

        Schema::create('annotations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vod_id')->constrained()->cascadeOnDelete();
            $table->foreignId('timestamp_id')->nullable()->constrained('timestamps')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type')->default('drawing');
            $table->decimal('frame_time_seconds', 10, 3)->nullable();
            $table->json('payload');
            $table->timestamps();

            $table->index(['vod_id', 'timestamp_id']);
        });

        Schema::create('game_assets', function (Blueprint $table) {
            $table->id();
            $table->string('game')->default('league_of_legends');
            $table->string('type');
            $table->string('version');
            $table->string('external_id');
            $table->string('slug');
            $table->string('name');
            $table->string('image_path')->nullable();
            $table->json('data')->nullable();
            $table->timestamps();

            $table->unique(['game', 'type', 'version', 'external_id']);
            $table->index(['game', 'type']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('game_assets');
        Schema::dropIfExists('annotations');
        Schema::dropIfExists('timestamps');
        Schema::dropIfExists('vod_assets');
        Schema::dropIfExists('vods');
        Schema::dropIfExists('review_session_user');
        Schema::dropIfExists('review_sessions');
        Schema::dropIfExists('players');
    }
};
