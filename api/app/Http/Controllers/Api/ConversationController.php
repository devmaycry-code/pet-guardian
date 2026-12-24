<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\ConversationResource;
use App\Http\Resources\HelpMessageResource;
use App\Models\HelpOffer;
use App\Models\User;
use App\Services\Notification\NotificationService;
use App\Services\Pet\ConversationService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

/** The route binding of HelpOffer keeps everybody but the two people out. */
class ConversationController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ConversationService $conversations) {}

    public function index(Request $request): JsonResponse
    {
        $page = $this->conversations->list($request->user('api'));

        return $this->success(ConversationResource::collection($page)->response()->getData(true));
    }

    public function show(Request $request, HelpOffer $offer): JsonResponse
    {
        return $this->conversation($offer, $request->user('api'));
    }

    public function messages(Request $request, HelpOffer $offer): JsonResponse
    {
        $data = $request->validate(['after' => ['nullable', 'integer', 'min:0']]);
        $page = $this->conversations->messages($offer, isset($data['after']) ? (int) $data['after'] : null);

        return $this->success(HelpMessageResource::collection($page)->response()->getData(true));
    }

    public function send(Request $request, HelpOffer $offer): JsonResponse
    {
        $data = $request->validate(['content' => ['required', 'string', 'max:1000']]);

        return $this->success(new HelpMessageResource($this->conversations->send($offer, $request->user('api'), $data['content'])), 201, 'Mensagem enviada');
    }

    public function read(Request $request, HelpOffer $offer, NotificationService $notifications): JsonResponse
    {
        $data = $request->validate(['last_id' => ['required', 'integer', 'min:1']]);
        $this->conversations->markRead($offer, $request->user('api'), min((int) $data['last_id'], (int) $offer->latestMessage?->id));

        return $this->success(['unread' => $notifications->unreadCount($request->user('api'))]);
    }

    public function block(Request $request, HelpOffer $offer): JsonResponse
    {
        $this->conversations->setBlocked($offer, $request->user('api'), true);

        return $this->conversation($offer, $request->user('api'));
    }

    public function unblock(Request $request, HelpOffer $offer): JsonResponse
    {
        $this->conversations->setBlocked($offer, $request->user('api'), false);

        return $this->conversation($offer, $request->user('api'));
    }

    private function conversation(HelpOffer $offer, User $viewer): JsonResponse
    {
        $other = $offer->otherSide($viewer);

        return $this->success((new ConversationResource($offer))->resolve() + [
            'open' => $offer->isOpen(),
            'blocked_by_me' => $other !== null && $viewer->blockedUsers()->whereKey($other->id)->exists(),
        ]);
    }
}
