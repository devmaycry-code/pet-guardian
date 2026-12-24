<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        $repeated = DB::table('users')->groupByRaw('LOWER(email)')->havingRaw('COUNT(*) > 1')->selectRaw('MIN(id) AS id')->pluck('id');

        if ($repeated->isNotEmpty()) {
            throw new RuntimeException('Some accounts have the same e-mail in different letter case. Change or remove one of each pair, then migrate again. First account of each pair: '.$repeated->implode(', '));
        }

        Schema::table('users', function (Blueprint $table): void {
            $table->unsignedInteger('session_version')->default(0);
        });

        DB::table('users')->update(['email' => DB::raw('LOWER(email)')]);
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn('session_version');
        });
    }
};
