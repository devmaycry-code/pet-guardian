<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\TimelinePost;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TimelineLikeController extends Controller
{
    use ApiResponse;

    public function store(Request $request, TimelinePost $post): JsonResponse
    {
        $post->likes()->syncWithoutDetaching([$request->user('api')->id]);

        return $this->likeState($post, true, 'Você curtiu esta novidade');
    }

    public function destroy(Request $request, TimelinePost $post): JsonResponse
    {
        $post->likes()->detach($request->user('api')->id);

        return $this->likeState($post, false, 'Você removeu sua curtida');
    }

    private function likeState(TimelinePost $post, bool $liked, string $message): JsonResponse
    {
        return $this->success(['liked' => $liked, 'likes_count' => $post->likes()->count()], 200, $message);
    }
}
