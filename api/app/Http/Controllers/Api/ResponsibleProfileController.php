<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\Organization\StoreOrganizationRequest;
use App\Http\Requests\TemporaryHome\StoreTemporaryHomeRequest;
use App\Http\Resources\OrganizationResource;
use App\Http\Resources\TemporaryHomeResource;
use App\Services\Organization\ResponsibleProfileService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;

class ResponsibleProfileController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ResponsibleProfileService $profileService) {}

    public function storeOrganization(StoreOrganizationRequest $request): JsonResponse
    {
        return $this->success(new OrganizationResource($this->profileService->createOrganization($request->user('api'), $request->validated())), 201, 'Organization created');
    }

    public function storeTemporaryHome(StoreTemporaryHomeRequest $request): JsonResponse
    {
        return $this->success(new TemporaryHomeResource($this->profileService->createTemporaryHome($request->user('api'), $request->validated())), 201, 'Temporary home created');
    }
}
