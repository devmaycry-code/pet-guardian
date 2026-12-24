<?php

namespace App\Models;

use App\Enums\ReportStatus;
use App\Jobs\RecalculateTrustScoreJob;
use Illuminate\Database\Eloquent\Model;

class Report extends Model
{
    protected $fillable = ['reporter_user_id', 'target_type', 'target_id', 'reason', 'description', 'status', 'resolved_at', 'resolution_note', 'resolved_by', 'target_text', 'target_user_id'];

    protected static function booted(): void
    {
        static::updated(function (self $report): void {
            if ($report->wasChanged('status')) {
                RecalculateTrustScoreJob::dispatch($report->target_type, $report->target_id)->afterCommit();
            }
        });
    }

    public function reporter()
    {
        return $this->belongsTo(User::class, 'reporter_user_id');
    }

    /** Author of the reported comment, or the other person of a reported conversation. */
    public function targetUser()
    {
        return $this->belongsTo(User::class, 'target_user_id');
    }

    /** Empty after the reported comment is deleted; only meaningful for comment reports. */
    public function targetComment()
    {
        return $this->belongsTo(TimelineComment::class, 'target_id');
    }

    protected function casts(): array
    {
        return [
            'status' => ReportStatus::class,
            'resolved_at' => 'datetime',
        ];
    }
}
