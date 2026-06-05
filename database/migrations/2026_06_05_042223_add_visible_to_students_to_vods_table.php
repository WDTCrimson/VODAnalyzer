<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('vods', function (Blueprint $table) {
            $table->boolean('visible_to_students')->default(false)->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('vods', function (Blueprint $table) {
            $table->dropColumn('visible_to_students');
        });
    }
};
