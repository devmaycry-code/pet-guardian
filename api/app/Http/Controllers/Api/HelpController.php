<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Help\StoreHelpOfferRequest;
use App\Http\Requests\Help\StoreHelpRequestRequest;
use App\Http\Resources\HelpRequestResource;
use App\Models\Pet;
use App\Services\Pet\HelpService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Gate;

class HelpController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly HelpService $helpService) {}

    public function store(StoreHelpRequestRequest $request, Pet $pet): JsonResponse
    {
        return $this->success(new HelpRequestResource($this->helpService->open($pet, $request->validated())), 201, 'Pedido de ajuda publicado');
    }

    public function destroy(Pet $pet): JsonResponse
    {
        Gate::authorize('update', $pet);
        $this->helpService->close($pet);

        return $this->success(null, 200, 'Pedido de ajuda encerrado');
    }

    public function offer(StoreHelpOfferRequest $request, Pet $pet): JsonResponse
    {
        $offer = $this->helpService->offer($pet, $request->user('api'), $request->validated('message'));

        return $this->success(['conversation_id' => $offer->id], 201, 'Sua mensagem foi enviada para quem cuida do pet');
    }
}
