<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('pets', function (Blueprint $table): void {
            $table->foreignId('user_id')->nullable()->constrained()->cascadeOnDelete();
            $table->timestamp('hidden_at')->nullable();
        });

        Schema::create('help_requests', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->string('type');
            $table->text('description');
            $table->timestamp('closed_at')->nullable();
            $table->timestamps();
        });

        // One open request per pet, even with simultaneous submissions.
        DB::statement('CREATE UNIQUE INDEX help_requests_one_open_per_pet ON help_requests (pet_id) WHERE closed_at IS NULL');

        Schema::create('help_offers', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('help_request_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('message');
            $table->timestamps();

            $table->unique(['help_request_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('help_offers');
        Schema::dropIfExists('help_requests');

        Schema::table('pets', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('user_id');
            $table->dropColumn('hidden_at');
        });
    }
};
