<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Models\Pet;
use App\Services\Notification\NotificationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class PetFollowController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly NotificationService $notifications) {}

    public function store(Request $request, Pet $pet): JsonResponse
    {
        $user = $request->user('api');

        if ($user->followedPets()->syncWithoutDetaching([$pet->id])['attached']) {
            $this->notifications->followed($pet, $user);
        }
        $user->loadMissing(['organization', 'temporaryHome']);

        return $this->success(new UserResource($user), 200, 'Você está seguindo este pet');
    }

    public function destroy(Request $request, Pet $pet): JsonResponse
    {
        $user = $request->user('api');

        if ($user->followedPets()->detach($pet->id)) {
            $this->notifications->unfollowed($pet, $user);
        }
        $user->loadMissing(['organization', 'temporaryHome']);

        return $this->success(new UserResource($user), 200, 'Você deixou de seguir este pet');
    }
}
