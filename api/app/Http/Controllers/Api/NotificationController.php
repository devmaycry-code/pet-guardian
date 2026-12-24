<?php

namespace App\Http\Controllers\Api;

use App\Enums\NotificationType;
use App\Http\Controllers\Controller;
use App\Http\Resources\NotificationResource;
use App\Http\Resources\UserResource;
use App\Services\Notification\NotificationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class NotificationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly NotificationService $notifications) {}

    public function index(Request $request): JsonResponse
    {
        $page = $this->notifications->list($request->user('api'));

        return $this->success(NotificationResource::collection($page)->response()->getData(true));
    }

    public function unreadCount(Request $request): JsonResponse
    {
        return $this->success(['unread' => $this->notifications->unreadCount($request->user('api'))]);
    }

    public function read(Request $request): JsonResponse
    {
        $data = $request->validate(['ids' => ['required', 'array', 'max:100'], 'ids.*' => ['integer']]);
        $this->notifications->markRead($request->user('api'), $data['ids']);

        return $this->unreadCount($request);
    }

    public function preferences(Request $request): JsonResponse
    {
        $data = $request->validate(['muted' => ['present', 'array'], 'muted.*' => [Rule::enum(NotificationType::class)]]);
        $user = $request->user('api');
        $user->forceFill(['muted_notifications' => array_values(array_unique($data['muted']))])->save();

        return $this->success(new UserResource($user), 200, 'Preferências salvas');
    }
}
