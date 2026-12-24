<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('help_messages', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('help_offer_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->text('content');
            $table->timestamps();

            $table->index(['help_offer_id', 'id']);
        });

        // The offer becomes a conversation, and its text the first message.
        DB::statement('INSERT INTO help_messages (help_offer_id, user_id, content, created_at, updated_at) SELECT id, user_id, message, created_at, created_at FROM help_offers ORDER BY id');

        Schema::table('help_offers', function (Blueprint $table): void {
            $table->dropColumn('message');
            // Who took care of the pet when help was offered: a later caretaker does not read the conversation.
            $table->foreignId('caretaker_id')->nullable()->constrained('users')->cascadeOnDelete();
            // Last message each side has seen.
            $table->unsignedBigInteger('helper_read_id')->default(0);
            $table->unsignedBigInteger('caretaker_read_id')->default(0);

            $table->index('user_id');
            $table->index('caretaker_id');
        });

        // The same rule as Pet::caretaker().
        DB::statement(<<<'SQL'
            UPDATE help_offers SET caretaker_id = (
                SELECT NULLIF(COALESCE(CASE WHEN o.id IS NOT NULL THEN o.user_id ELSE h.user_id END, p.user_id), help_offers.user_id)
                FROM help_requests r
                JOIN pets p ON p.id = r.pet_id
                LEFT JOIN organizations o ON o.id = p.organization_id
                LEFT JOIN temporary_homes h ON h.id = p.temporary_home_id
                WHERE r.id = help_offers.help_request_id
            )
            SQL);

        Schema::create('user_blocks', function (Blueprint $table): void {
            $table->foreignId('blocker_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('blocked_id')->constrained('users')->cascadeOnDelete();
            $table->timestamps();

            $table->primary(['blocker_id', 'blocked_id']);
            $table->index('blocked_id');
        });

        Schema::table('users', function (Blueprint $table): void {
            $table->renameColumn('comments_blocked_at', 'restricted_at');
        });

        DB::statement("CREATE UNIQUE INDEX reports_one_open_per_conversation ON reports (reporter_user_id, target_id) WHERE target_type = 'conversation' AND status = 'OPEN'");
    }

    /** Keeps the offer text; the answers have no place in the previous schema. */
    public function down(): void
    {
        DB::statement('DROP INDEX reports_one_open_per_conversation');

        Schema::table('users', function (Blueprint $table): void {
            $table->renameColumn('restricted_at', 'comments_blocked_at');
        });
        Schema::dropIfExists('user_blocks');

        DB::table('notifications')->where('type', 'message')->delete();

        Schema::table('help_offers', function (Blueprint $table): void {
            $table->dropIndex(['user_id']);
            $table->dropIndex(['caretaker_id']);
            $table->dropConstrainedForeignId('caretaker_id');
            $table->dropColumn(['helper_read_id', 'caretaker_read_id']);
            $table->text('message')->default('');
        });
        DB::statement("UPDATE help_offers SET message = COALESCE((SELECT content FROM help_messages m WHERE m.help_offer_id = help_offers.id ORDER BY m.id LIMIT 1), '')");

        Schema::dropIfExists('help_messages');
    }
};
