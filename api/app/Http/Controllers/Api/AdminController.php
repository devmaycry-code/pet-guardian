<?php

namespace App\Http\Controllers\Api;

use App\Enums\ReportStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Admin\UpdateReportRequest;
use App\Http\Resources\Admin\AdminReportResource;
use App\Http\Resources\Admin\ResponsibleResource;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TemporaryHome;
use App\Models\User;
use App\Services\Admin\ReviewService;
use App\Traits\ApiResponse;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;

class AdminController extends Controller
{
    use ApiResponse;

    public function __construct(private readonly ReviewService $reviewService) {}

    public function organizations(Request $request): JsonResponse
    {
        return $this->responsibles($request, Organization::class);
    }

    public function temporaryHomes(Request $request): JsonResponse
    {
        return $this->responsibles($request, TemporaryHome::class);
    }

    public function verifyOrganization(Request $request, Organization $organization): JsonResponse
    {
        return $this->verify($request, $organization);
    }

    public function verifyTemporaryHome(Request $request, TemporaryHome $temporaryHome): JsonResponse
    {
        return $this->verify($request, $temporaryHome);
    }

    public function petVisibility(Request $request, Pet $pet): JsonResponse
    {
        $request->validate(['hidden' => ['required', 'boolean']]);
        $this->reviewService->setPetHidden($pet, $request->boolean('hidden'));

        return $this->success(['hidden' => $pet->hidden_at !== null], 200, $pet->hidden_at ? 'Perfil tirado do ar' : 'Perfil de volta ao ar');
    }

    public function commentsAccess(Request $request, User $user): JsonResponse
    {
        $request->validate(['blocked' => ['required', 'boolean']]);
        $this->reviewService->setCommentsBlocked($user, $request->boolean('blocked'));

        return $this->success(['blocked' => $user->comments_blocked_at !== null], 200, $user->comments_blocked_at ? 'A conta não pode mais comentar' : 'A conta pode comentar de novo');
    }

    public function reports(Request $request): JsonResponse
    {
        $request->validate(['status' => ['nullable', Rule::enum(ReportStatus::class)]]);
        $reports = $this->reviewService->reports($request->enum('status', ReportStatus::class));

        return $this->success(AdminReportResource::collection($reports)->response()->getData(true));
    }

    public function updateReport(UpdateReportRequest $request, Report $report): JsonResponse
    {
        return $this->success(new AdminReportResource($this->reviewService->review(
            $report,
            $request->user('api'),
            $request->enum('status', ReportStatus::class),
            $request->validated('resolution_note'),
        )));
    }

    /**
     * @param  class-string<Organization|TemporaryHome>  $model
     */
    private function responsibles(Request $request, string $model): JsonResponse
    {
        $request->validate(['verified' => ['nullable', 'boolean']]);
        $verified = $request->filled('verified') ? $request->boolean('verified') : null;

        return $this->success(
            ResponsibleResource::collection($this->reviewService->responsibles($model, $verified))->response()->getData(true)
        );
    }

    private function verify(Request $request, Organization|TemporaryHome $target): JsonResponse
    {
        $request->validate(['verified' => ['required', 'boolean']]);

        return $this->success(new ResponsibleResource(
            $this->reviewService->verify($target, $request->user('api'), $request->boolean('verified'))
        ));
    }
}
