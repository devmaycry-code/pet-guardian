<?php

namespace App\Services\Admin;

use App\Enums\ReportStatus;
use App\Enums\UserRole;
use App\Models\HelpRequest;
use App\Models\Organization;
use App\Models\Pet;
use App\Models\Report;
use App\Models\TemporaryHome;
use App\Models\User;
use Illuminate\Contracts\Pagination\LengthAwarePaginator;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

class ReviewService
{
    private const PER_PAGE = 20;

    /** What waits for the team, and how much there is in the site. */
    public function overview(): array
    {
        $totals = fn (string $model): array => [
            'total' => $model::query()->count(),
            'recent' => $model::query()->where('created_at', '>=', now()->subDays(7))->count(),
        ];

        return [
            'pending' => [
                'open_reports' => Report::query()->where('status', ReportStatus::OPEN)->count(),
                'reviewing_reports' => Report::query()->where('status', ReportStatus::REVIEWING)->count(),
                'organizations' => Organization::query()->where('verified', false)->count(),
                'temporary_homes' => TemporaryHome::query()->where('verified', false)->count(),
            ],
            'totals' => [
                'users' => $totals(User::class),
                'pets' => $totals(Pet::class),
                'help_requests' => $totals(HelpRequest::class),
            ],
            'open_help_requests' => HelpRequest::query()->whereNull('closed_at')->count(),
        ];
    }

    /**
     * @param  array{search?: string|null, role?: string|null, restricted?: mixed}  $filters
     */
    public function users(array $filters): LengthAwarePaginator
    {
        // Every pet the account takes care of: its own, of its organization and of its temporary home.
        $pets = Pet::query()->selectRaw('count(*)')->where(fn ($query) => $query
            ->whereColumn('pets.user_id', 'users.id')
            ->orWhereIn('organization_id', Organization::query()->select('id')->whereColumn('organizations.user_id', 'users.id'))
            ->orWhereIn('temporary_home_id', TemporaryHome::query()->select('id')->whereColumn('temporary_homes.user_id', 'users.id')));

        return User::query()
            ->select('users.*')
            ->selectSub($pets, 'pets_count')
            ->when($filters['search'] ?? null, fn ($query, $search) => $query->whereAny(
                ['name', 'email'],
                $query->getConnection()->getDriverName() === 'pgsql' ? 'ilike' : 'like',
                "%{$search}%"
            ))
            ->when($filters['role'] ?? null, fn ($query, $role) => $query->where('role', $role))
            ->when($filters['restricted'] ?? false, fn ($query) => $query->whereNotNull('restricted_at'))
            ->latest('id')
            ->paginate(self::PER_PAGE);
    }

    /**
     * @param  class-string<Organization|TemporaryHome>  $model
     */
    public function responsibles(string $model, ?bool $verified): LengthAwarePaginator
    {
        return $model::query()
            ->with('user')
            ->when($verified !== null, fn ($query) => $query->where('verified', $verified))
            ->oldest('id')
            ->paginate(self::PER_PAGE);
    }

    public function verify(Organization|TemporaryHome $target, User $admin, bool $verified): Organization|TemporaryHome
    {
        $target->update([
            'verified' => $verified,
            'verified_at' => $verified ? now() : null,
            'verified_by' => $admin->id,
        ]);

        return $target->refresh()->load('user');
    }

    public function setPetHidden(Pet $pet, bool $hidden): void
    {
        $pet->forceFill(['hidden_at' => $hidden ? now() : null])->save();
    }

    public function setRestricted(User $user, bool $restricted): void
    {
        abort_if($restricted && $user->role === UserRole::ADMIN, 422, 'Contas de administrador não podem ser suspensas.');

        $user->forceFill(['restricted_at' => $restricted ? now() : null])->save();
    }

    public function reports(?ReportStatus $status): LengthAwarePaginator
    {
        $reports = Report::query()
            ->with(['reporter', 'targetUser'])
            ->when($status, fn ($query) => $query->where('status', $status->value))
            ->oldest('id')
            ->paginate(self::PER_PAGE);

        $this->attachTargetNames($reports->getCollection());

        return $reports;
    }

    public function review(Report $report, User $admin, ReportStatus $status, ?string $note): Report
    {
        $closed = $status !== ReportStatus::REVIEWING;

        $report->update([
            'status' => $status,
            'resolution_note' => $note,
            'resolved_by' => $closed ? $admin->id : null,
            'resolved_at' => $closed ? now() : null,
        ]);

        $this->attachTargetNames(collect([$report->load(['reporter', 'targetUser'])]));

        return $report;
    }

    /**
     * @param  Collection<int, Report>  $reports
     */
    private function attachTargetNames(Collection $reports): void
    {
        $ids = fn (string $type) => $reports->where('target_type', $type)->pluck('target_id');

        $pets = Pet::query()->whereKey($ids('pet'))->get(['id', 'name', 'slug', 'hidden_at'])->keyBy('id');
        $names = [
            'pet' => $pets->map->name,
            'organization' => Organization::query()->whereKey($ids('organization'))->pluck('name', 'id'),
            'temporary_home' => TemporaryHome::query()->whereKey($ids('temporary_home'))->with('user')->get()
                ->mapWithKeys(fn (TemporaryHome $home) => [$home->id => $home->user?->name]),
        ];

        (new EloquentCollection($reports->where('target_type', 'comment')))->load('targetComment.post.pet');

        $reports->each(function (Report $report) use ($names, $pets): void {
            // Not a column: a relation-like value that only the admin list shows.
            $report->setRelation('targetPet', $report->target_type === 'pet' ? $pets->get($report->target_id) : null);
            $report->target_name = in_array($report->target_type, ['comment', 'conversation'], true)
                ? $report->targetUser?->name
                : $names[$report->target_type][$report->target_id] ?? null;
            $report->syncOriginalAttribute('target_name');
        });
    }
}
