<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Timeline\StoreCommentRequest;
use App\Http\Resources\TimelineCommentResource;
use App\Models\TimelineComment;
use App\Models\TimelinePost;
use App\Services\Timeline\CommentService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class TimelineCommentController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly CommentService $commentService) {}

    public function index(TimelinePost $post): JsonResponse
    {
        return $this->success(TimelineCommentResource::collection($this->commentService->list($post))->response()->getData(true));
    }

    public function store(StoreCommentRequest $request, TimelinePost $post): JsonResponse
    {
        $comment = $this->commentService->create($post, $request->user('api'), $request->validated('content'));

        return $this->success(new TimelineCommentResource($comment), 201, 'Comentário publicado');
    }

    public function destroy(TimelineComment $comment): JsonResponse
    {
        Gate::authorize('delete', $comment);
        $this->commentService->delete($comment);

        return $this->success(null, 200, 'Comentário excluído');
    }
}
