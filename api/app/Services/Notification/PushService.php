<?php

namespace App\Services\Notification;

use App\Enums\NotificationType;
use App\Models\Notification;
use App\Models\PushSubscription;
use App\Models\User;
use GuzzleHttp\Client;
use GuzzleHttp\Psr7\HttpFactory;
use Illuminate\Support\Facades\Log;
use Minishlink\WebPush\ContentEncoding;
use Minishlink\WebPush\Subscription;
use Minishlink\WebPush\WebPush;
use Psr\Http\Client\ClientInterface;
use Psr\Log\NullLogger;
use Throwable;

/** Shows on the phone, with the site closed, the notifications that wait for an answer. */
class PushService
{
    private const TYPES = [NotificationType::MESSAGE, NotificationType::HELP_OFFER, NotificationType::COMMENT];

    private const MAX_DEVICES = 10;

    private const SECONDS_IN_A_DAY = 86400;

    public function __construct(private readonly ?ClientInterface $client = null) {}

    /** Public half of the keys of the site, or null while push is not configured. */
    public static function publicKey(): ?string
    {
        return config('services.vapid.private_key') ? (config('services.vapid.public_key') ?: null) : null;
    }

    public static function covers(NotificationType $type): bool
    {
        return self::publicKey() !== null && in_array($type, self::TYPES, true);
    }

    /** A browser belongs to whoever is signed in on it now. */
    public function subscribe(User $user, string $endpoint, string $publicKey, string $authToken): void
    {
        PushSubscription::query()->updateOrCreate(['endpoint_hash' => PushSubscription::hashOf($endpoint)], [
            'user_id' => $user->id,
            'endpoint' => $endpoint,
            'public_key' => $publicKey,
            'auth_token' => $authToken,
            'session_version' => $user->session_version,
        ])->touch();

        $kept = PushSubscription::query()->where('user_id', $user->id)->latest('updated_at')->latest('id')->limit(self::MAX_DEVICES)->pluck('id');
        PushSubscription::query()->where('user_id', $user->id)->whereNotIn('id', $kept)->delete();
    }

    public function unsubscribe(User $user, string $endpoint): void
    {
        PushSubscription::query()->where('user_id', $user->id)->where('endpoint_hash', PushSubscription::hashOf($endpoint))->delete();
    }

    /** Skips what was read, muted or taken down since the event. */
    public function send(Notification $notification): void
    {
        $user = User::query()->find($notification->user_id);
        $notification = $user ? Notification::query()->shownTo($user)->unread()->with(['pet', 'post'])->find($notification->id) : null;

        if (! $notification || ! self::covers($notification->type) || $user->mutes($notification->type)) {
            return;
        }

        $devices = PushSubscription::query()->where('user_id', $user->id)->where('session_version', $user->session_version)->get();

        if ($devices->isEmpty()) {
            return;
        }

        $payload = json_encode($this->payload($notification), JSON_THROW_ON_ERROR);
        $factory = new HttpFactory;
        $push = new WebPush(
            ['VAPID' => [
                'subject' => config('services.vapid.subject'),
                'publicKey' => config('services.vapid.public_key'),
                'privateKey' => config('services.vapid.private_key'),
            ]],
            ['TTL' => self::SECONDS_IN_A_DAY, 'urgency' => 'high'],
            $this->client ?? new Client(['connect_timeout' => 5, 'timeout' => 10]),
            $factory,
            $factory,
            // Without a logger, the hint about an optional extension (GMP) would become an exception.
            logger: new NullLogger,
        );

        foreach ($devices as $device) {
            $this->sendTo($push, $device, $payload);
        }
    }

    /** One device failing does not keep the others from receiving it. */
    private function sendTo(WebPush $push, PushSubscription $device, string $payload): void
    {
        try {
            $report = $push->sendOneNotification(
                new Subscription($device->endpoint, $device->public_key, $device->auth_token, ContentEncoding::aes128gcm),
                $payload,
            );
        } catch (Throwable $error) {
            report($error);

            return;
        }

        if ($report->isSubscriptionExpired()) {
            $device->delete();
        } elseif (! $report->isSuccess()) {
            // Without the address, which would let others send to the device.
            Log::warning('Push notification refused.', ['device' => $device->id, 'status' => $report->getResponse()?->getStatusCode()]);
        }
    }

    /**
     * It appears on the locked screen: says who wrote, never what.
     *
     * @return array{title: string, body: string, path: string, tag: string}
     */
    private function payload(Notification $notification): array
    {
        $actor = $notification->actors()->with('organization')->orderByDesc('notification_actors.updated_at')->first()?->publicName() ?? 'Alguém';
        $pet = $notification->pet;

        return [
            'title' => match ($notification->type) {
                NotificationType::MESSAGE => "{$actor} enviou mensagem sobre {$pet->name}",
                NotificationType::HELP_OFFER => "{$actor} quer ajudar {$pet->name}",
                default => "{$actor} comentou em uma novidade de {$pet->name}",
            },
            'body' => 'Toque para ver e responder.',
            'path' => $notification->help_offer_id
                ? "/messages/{$notification->help_offer_id}"
                : "/pets/{$pet->slug}?update={$notification->timeline_post_id}&comments=1&notification={$notification->id}",
            'tag' => "notification-{$notification->id}",
        ];
    }
}
