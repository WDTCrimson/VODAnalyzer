<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->enum('role', ['coach', 'student'])->default('coach')->after('email');
            $table->foreignId('coach_id')->nullable()->constrained('users')->nullOnDelete()->after('role');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropForeign(['coach_id']);
            $table->dropColumn(['role', 'coach_id']);
        });
    }
};
