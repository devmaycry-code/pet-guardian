<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('timeline_post_likes', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('timeline_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->unique(['timeline_post_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('timeline_post_likes');
    }
};
