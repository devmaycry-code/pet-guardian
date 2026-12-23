<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('timeline_posts', function (Blueprint $table): void {
            $table->string('donation_url', 500)->nullable();
        });

        // Accounts created before the confirmation existed keep their access.
        DB::table('users')->whereNull('email_verified_at')->update(['email_verified_at' => now()]);
    }

    public function down(): void
    {
        Schema::table('timeline_posts', function (Blueprint $table): void {
            $table->dropColumn('donation_url');
        });
    }
};
