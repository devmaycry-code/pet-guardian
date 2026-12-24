<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('timeline_comments', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('timeline_post_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('content', 500);
            $table->timestamps();

            $table->index(['timeline_post_id', 'id']);
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->timestamp('comments_blocked_at')->nullable();
            $table->json('muted_notifications')->nullable();
        });

        // A copy, because the reported comment may be deleted before the review.
        Schema::table('reports', function (Blueprint $table): void {
            $table->text('target_text')->nullable();
            $table->foreignId('target_user_id')->nullable()->constrained('users')->nullOnDelete();
        });
        DB::statement("CREATE UNIQUE INDEX reports_one_per_comment ON reports (reporter_user_id, target_id) WHERE target_type = 'comment'");

        Schema::create('notifications', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('type', 20);
            $table->foreignId('pet_id')->constrained()->cascadeOnDelete();
            $table->foreignId('timeline_post_id')->nullable()->constrained()->cascadeOnDelete();
            $table->foreignId('help_offer_id')->nullable()->constrained()->cascadeOnDelete();
            $table->timestamp('read_at')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'updated_at']);
            $table->index('timeline_post_id');
        });
        // Unread events about the same subject share one notification, even with simultaneous actions.
        DB::statement('CREATE UNIQUE INDEX notifications_one_unread ON notifications (user_id, type, pet_id, COALESCE(timeline_post_id, 0), COALESCE(help_offer_id, 0)) WHERE read_at IS NULL');

        Schema::create('notification_actors', function (Blueprint $table): void {
            $table->foreignId('notification_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['notification_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('notification_actors');
        Schema::dropIfExists('notifications');
        DB::statement('DROP INDEX reports_one_per_comment');

        Schema::table('reports', function (Blueprint $table): void {
            $table->dropConstrainedForeignId('target_user_id');
            $table->dropColumn('target_text');
        });
        Schema::table('users', function (Blueprint $table): void {
            $table->dropColumn(['comments_blocked_at', 'muted_notifications']);
        });
        Schema::dropIfExists('timeline_comments');
    }
};
