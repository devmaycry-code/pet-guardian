<?php

namespace App\Services\Reports;

use App\Enums\ReportStatus;
use App\Jobs\SendPetGuardianEmailJob;
use App\Mail\ReportReceivedMail;
use App\Models\HelpMessage;
use App\Models\HelpOffer;
use App\Models\Report;
use App\Models\TimelineComment;
use App\Models\User;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Validation\ValidationException;

class ReportService
{
    private const REPORTED_MESSAGES = 50;

    public function create(User $user, array $data): Report
    {
        $snapshot = match ($data['target_type']) {
            'comment' => $this->commentSnapshot($user, $data['target_id']),
            'conversation' => $this->conversationSnapshot($user, $data['target_id']),
            default => [],
        };

        try {
            $report = Report::create($snapshot + [
                'reporter_user_id' => $user->id,
                'status' => ReportStatus::OPEN->value,
                'description' => $data['description'] ?? '',
            ] + $data);
        } catch (UniqueConstraintViolationException) {
            throw ValidationException::withMessages(['target_id' => $data['target_type'] === 'comment'
                ? 'Você já denunciou este comentário.'
                : 'Você já denunciou esta conversa. A equipe vai analisar.']);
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

    /**
     * The team only sees this copy, never the conversation. It is structured, so nobody
     * can fake a line of the other person inside a message.
     *
     * @return array{target_text: string, target_user_id: int}
     */
    private function conversationSnapshot(User $user, int $id): array
    {
        $offer = HelpOffer::query()->of($user)->find($id);
        $other = $offer?->otherSide($user);

        if (! $other) {
            throw ValidationException::withMessages(['target_id' => 'Esta conversa não está disponível.']);
        }

        $messages = $offer->messages()->with('user:id,name')->latest('id')->limit(self::REPORTED_MESSAGES)->get()->reverse()
            ->map(fn (HelpMessage $message): array => [
                'author' => $message->user->name,
                'reported' => $message->user_id === $other->id,
                'content' => $message->content,
                'created_at' => $message->created_at->toJSON(),
            ]);

        return ['target_text' => $messages->values()->toJson(JSON_UNESCAPED_UNICODE), 'target_user_id' => $other->id];
    }

    public function my(User $user): Collection
    {
        return Report::query()
            ->where('reporter_user_id', $user->id)
            ->latest()
            ->get();
    }
}
