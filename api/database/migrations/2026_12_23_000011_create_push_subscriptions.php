<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('push_subscriptions', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('endpoint');
            // Addresses are too long to index.
            $table->char('endpoint_hash', 64)->unique();
            $table->string('public_key', 100);
            $table->string('auth_token', 50);
            // Stops working with the session it was created in, e.g. after a password change.
            $table->unsignedInteger('session_version');
            $table->timestamps();

            $table->index('user_id');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('push_subscriptions');
    }
};
