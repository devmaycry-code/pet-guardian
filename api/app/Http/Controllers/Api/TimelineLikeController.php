<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TimelinePost;
use App\Services\Notification\NotificationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TimelineLikeController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly NotificationService $notifications) {}

    public function store(Request $request, TimelinePost $post): JsonResponse
    {
        $user = $request->user('api');

        if ($post->likes()->syncWithoutDetaching([$user->id])['attached']) {
            $this->notifications->liked($post, $user);
        }

        return $this->likeState($post, true, 'Você curtiu esta novidade');
    }

    public function destroy(Request $request, TimelinePost $post): JsonResponse
    {
        $user = $request->user('api');

        if ($post->likes()->detach($user->id)) {
            $this->notifications->unliked($post, $user);
        }

        return $this->likeState($post, false, 'Você removeu sua curtida');
    }

    private function likeState(TimelinePost $post, bool $liked, string $message): JsonResponse
    {
        return $this->success(['liked' => $liked, 'likes_count' => $post->likes()->count()], 200, $message);
    }
}
