<?php

namespace App\Services\Reports;

use App\Enums\ReportStatus;
use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\ReportReceivedMail;
use App\Models\Report;
use App\Models\TimelineComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class ReportService
{
    public function create(User $user, array $data): Report
    {
        $comment = $data['target_type'] === 'comment' ? $this->commentSnapshot($user, $data['target_id']) : [];

        try {
            $report = Report::create($comment + [
                'reporter_user_id' => $user->id,
                'status' => ReportStatus::OPEN->value,
                'description' => $data['description'] ?? '',
            ] + $data);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['target_id' => 'Você já denunciou este comentário.']);
        }

        SendPetGuardianEmailJob::queueFor($user, new ReportReceivedMail($report));

        return $report;
    }

    /** @return array{target_text: string, target_user_id: int} */
    private function commentSnapshot(User $user, int $id): array
    {
        $comment = TimelineComment::query()->find($id);

        if (! $comment?->post->pet->isVisibleTo($user)) {
            throw ValidationException::withMessages(['target_id' => 'Este comentário já foi excluído.']);
        }

        if ($comment->user_id === $user->id) {
            throw ValidationException::withMessages(['target_id' => 'Este comentário é seu. Você pode excluí-lo.']);
        }

        return ['target_text' => $comment->content, 'target_user_id' => $comment->user_id];
    }

    public function my(User $user): Collection
    {
        return Report::query()
            ->where('reporter_user_id', $user->id)
            ->latest()
            ->get();
    }
}
