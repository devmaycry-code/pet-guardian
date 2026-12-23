<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Timeline\StoreTimelinePostRequest;
use App\Http\Resources\TimelinePostResource;
use App\Models\Pet;
use App\Services\Timeline\TimelineService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TimelineController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly TimelineService $timelineService) {}

    public function index(Request $request, Pet $pet): JsonResponse
    {
        return $this->success(TimelinePostResource::collection($this->timelineService->list($pet, $request->user('api'))));
    }

    public function feed(Request $request): JsonResponse
    {
        $posts = $this->timelineService->feed($request->user('api'));

        return $this->success(TimelinePostResource::collection($posts)->response()->getData(true));
    }

    public function store(StoreTimelinePostRequest $request, Pet $pet): JsonResponse
    {
        return $this->success(
            new TimelinePostResource($this->timelineService->create($pet, $request->user('api'), $request->validated())),
            201,
            'Atualização publicada'
        );
    }
}
