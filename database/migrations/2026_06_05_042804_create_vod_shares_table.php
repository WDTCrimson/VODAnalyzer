<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('vod_shares', function (Blueprint $table) {
            $table->id();
            $table->foreignId('vod_id')->constrained()->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['vod_id', 'student_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('vod_shares');
    }
};
