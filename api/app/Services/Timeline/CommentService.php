<?php

namespace App\Services\Timeline;

use App\Jobs\NotifyCommentJob;
use App\Models\TimelineComment;
use App\Models\TimelinePost;
use App\Models\User;
use App\Services\Notification\NotificationService;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;

class CommentService
{
    private const PER_PAGE = 10;

    public function __construct(private readonly NotificationService $notifications) {}

    /** Newest first, so the first page is the current conversation. */
    public function list(TimelinePost $post): LengthAwarePaginator
    {
        $post->load(['pet.organization', 'pet.temporaryHome']);
        $comments = $post->comments()->with('user.organization')->latest('id')->paginate(self::PER_PAGE);
        $comments->getCollection()->each->setRelation('post', $post);

        return $comments;
    }

    public function create(TimelinePost $post, User $user, string $content): TimelineComment
    {
        abort_if($user->comments_blocked_at !== null, 403, 'A equipe suspendeu seus comentários por causa de uma denúncia.');

        $comment = $post->comments()->create(['user_id' => $user->id, 'content' => $content]);
        NotifyCommentJob::queueFor($comment);

        return $comment->setRelation('post', $post)->setRelation('user', $user);
    }

    public function delete(TimelineComment $comment): void
    {
        $comment->delete();
        $this->notifications->commentRemoved($comment);
    }
}
