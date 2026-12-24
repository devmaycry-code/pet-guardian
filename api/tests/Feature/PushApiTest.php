<?php

namespace Tests\Feature;

use App\Jobs\SendPushJob;
use App\Models\Notification;
use App\Models\Pet;
use App\Models\PushSubscription;
use App\Models\User;
use App\Services\Notification\PushService;
use GuzzleHttp\Client;
use GuzzleHttp\Exception\ConnectException;
use GuzzleHttp\Handler\MockHandler;
use GuzzleHttp\HandlerStack;
use GuzzleHttp\Middleware;
use GuzzleHttp\Psr7\Request;
use GuzzleHttp\Psr7\Response;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Minishlink\WebPush\VAPID;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Http\Client\ClientInterface;
use ReflectionMethod;
use Tests\TestCase;

class PushApiTest extends TestCase
{
    use RefreshDatabase;

    private User $tutor;

    private User $helper;

    private Pet $pet;

    /** @var array<int, array{request: Request}> */
    private array $sent = [];

    private MockHandler $service;

    protected function setUp(): void
    {
        parent::setUp();

        Mail::fake();
        $keys = VAPID::createVapidKeys();
        config()->set('services.vapid', ['subject' => 'https://petguardian.example', 'public_key' => $keys['publicKey'], 'private_key' => $keys['privateKey']]);

        $this->service = new MockHandler(array_fill(0, 20, new Response(201)));
        $stack = HandlerStack::create($this->service);
        $stack->push(Middleware::history($this->sent));
        $this->app->instance(ClientInterface::class, new Client(['handler' => $stack]));

        $this->tutor = User::factory()->create(['name' => 'Marina Rocha']);
        $this->helper = User::factory()->create(['name' => 'Caio Melo']);
        $this->pet = Pet::query()->create([
            'user_id' => $this->tutor->id, 'name' => 'Luna', 'slug' => 'luna', 'species' => 'cat', 'gender' => 'female', 'age' => '1 ano',
            'size' => 'small', 'story' => 'x', 'city' => 'Curitiba', 'state' => 'PR',
        ]);
    }

    public function test_only_what_waits_for_an_answer_is_sent(): void
    {
        $this->subscribe($this->tutor);
        $post = $this->pet->timelinePosts()->create(['user_id' => $this->tutor->id, 'title' => 'Vacina', 'content' => 'x', 'type' => 'UPDATE']);

        $this->as($this->helper)->postJson("/api/timeline/$post->id/like")->assertOk();
        $this->postJson('/api/pets/luna/follow')->assertOk();
        $this->assertCount(0, $this->sent);

        $this->postJson("/api/timeline/$post->id/comments", ['content' => 'Que linda'])->assertCreated();
        $this->postJson("/api/timeline/$post->id/comments", ['content' => 'Mesmo assunto'])->assertCreated();
        $this->assertCount(1, $this->sent);

        $messages = $this->offer();
        $this->assertCount(2, $this->sent);
        $this->postJson($messages, ['content' => 'Oi'])->assertCreated();
        $this->postJson($messages, ['content' => 'Oi?'])->assertCreated();
        $this->assertCount(3, $this->sent);

        $request = $this->sent[0]['request'];
        $this->assertSame('https://fcm.googleapis.com/fcm/send/a', (string) $request->getUri());
        $this->assertSame('aes128gcm', $request->getHeaderLine('Content-Encoding'));
        $this->assertStringStartsWith('vapid t=', $request->getHeaderLine('Authorization'));
    }

    public function test_what_appears_on_the_screen_says_who_and_never_what(): void
    {
        $url = $this->offer('Meu telefone é 9999');
        $this->postJson($url, ['content' => 'segredo'])->assertCreated();
        $post = $this->pet->timelinePosts()->create(['user_id' => $this->tutor->id, 'title' => 'Vacina', 'content' => 'x', 'type' => 'UPDATE']);
        $this->postJson("/api/timeline/$post->id/comments", ['content' => 'segredo'])->assertCreated();

        $payload = new ReflectionMethod(PushService::class, 'payload');
        $shown = Notification::query()->orderBy('id')->get()->map(fn (Notification $sent) => $payload->invoke(app(PushService::class), $sent));
        $conversation = str_replace(['/api/conversations', '/messages'], ['', ''], $url);

        $this->assertSame(['Caio quer ajudar Luna', 'Caio enviou mensagem sobre Luna', 'Caio comentou em uma novidade de Luna'], $shown->pluck('title')->all());
        $this->assertSame("/messages$conversation", $shown[1]['path']);
        $this->assertStringStartsWith("/pets/luna?update=$post->id&comments=1&notification=", $shown[2]['path']);
        foreach (['segredo', '9999', 'Melo'] as $private) {
            $this->assertStringNotContainsString($private, $shown->toJson());
        }
    }

    public function test_waits_and_skips_what_was_already_seen_muted_or_taken_down(): void
    {
        $this->subscribe($this->tutor);
        Queue::fake();
        $this->offer();
        Queue::assertPushed(SendPushJob::class, fn (SendPushJob $job): bool => $job->delay === 15);

        $notification = Notification::query()->first();
        $send = fn () => app(PushService::class)->send($notification);

        $this->pet->forceFill(['hidden_at' => now()])->save();
        $send();
        $this->pet->forceFill(['hidden_at' => null])->save();
        $this->tutor->forceFill(['muted_notifications' => ['help_offer']])->save();
        $send();
        $this->tutor->forceFill(['muted_notifications' => []])->save();
        $this->assertCount(0, $this->sent);

        $send();
        $this->assertCount(1, $this->sent);

        $notification->forceFill(['read_at' => now()])->save();
        $send();
        $this->assertCount(1, $this->sent);
    }

    public function test_device_belongs_to_the_session_that_is_open_on_it(): void
    {
        $this->subscribe($this->tutor);
        $this->subscribe($this->helper);
        $this->assertSame([$this->helper->id], PushSubscription::query()->pluck('user_id')->all());

        $this->subscribe($this->tutor, 'b');
        $this->as($this->helper)->deleteJson('/api/push-subscription', ['endpoint' => $this->endpoint('b')])->assertOk();
        $this->assertSame(2, PushSubscription::query()->count());

        // A password changed somewhere else ends that session, and its notifications with it.
        $this->tutor->forceFill(['session_version' => 1])->save();
        $this->offer();
        $this->assertCount(0, $this->sent);

        $this->subscribe($this->tutor, 'b');
        $this->as($this->tutor)->deleteJson('/api/push-subscription', ['endpoint' => $this->endpoint('b')])->assertOk();
        $this->assertSame(1, PushSubscription::query()->count());
    }

    public function test_keeps_the_ten_latest_devices(): void
    {
        foreach (range(1, 11) as $i) {
            $this->travel(1)->seconds();
            $this->subscribe($this->tutor, "d$i");
        }

        $kept = PushSubscription::query()->pluck('endpoint');
        $this->assertCount(10, $kept);
        $this->assertNotContains($this->endpoint('d1'), $kept);
    }

    public function test_gone_devices_are_forgotten_and_failures_do_not_reach_the_person(): void
    {
        foreach (['a', 'b', 'c', 'd'] as $i => $device) {
            $this->travel($i)->seconds();
            $this->subscribe($this->tutor, $device);
        }
        $this->service->reset();
        $this->service->append(new Response(410), new Response(500), new ConnectException('offline', new Request('POST', 'x')), new Response(201));

        $this->offer();
        $this->assertCount(4, $this->sent);
        $this->assertEqualsCanonicalizing(array_map($this->endpoint(...), ['b', 'c', 'd']), PushSubscription::query()->pluck('endpoint')->all());
    }

    #[DataProvider('endpoints')]
    public function test_only_known_push_services_are_accepted(string $endpoint, bool $accepted): void
    {
        $response = $this->as($this->tutor)->putJson('/api/push-subscription', ['endpoint' => $endpoint, 'keys' => $this->keys()]);

        $accepted ? $response->assertOk() : $response->assertUnprocessable()->assertJsonValidationErrors('endpoint');
    }

    public static function endpoints(): array
    {
        return [
            'google' => ['https://fcm.googleapis.com/fcm/send/abc:def', true],
            'mozilla' => ['https://updates.push.services.mozilla.com/wpush/v2/abc', true],
            'apple' => ['https://web.push.apple.com/abc', true],
            'microsoft' => ['https://wns2-bl2p.notify.windows.com/w/?token=abc%3d', true],
            'http' => ['http://fcm.googleapis.com/x', false],
            'internal' => ['https://127.0.0.1/x', false],
            'other site' => ['https://golpe.com/x', false],
            'ending' => ['https://fcm.googleapis.com.golpe.com/x', false],
            'similar' => ['https://golpenotify.windows.com/x', false],
            'user' => ['https://fcm.googleapis.com@golpe.com/x', false],
            'port' => ['https://fcm.googleapis.com:8080/x', false],
            'backslash' => ['https://golpe.com\\.push.apple.com/x', false],
        ];
    }

    public function test_needs_login_valid_keys_and_configuration(): void
    {
        $body = ['endpoint' => $this->endpoint(), 'keys' => $this->keys()];
        $this->putJson('/api/push-subscription', $body)->assertUnauthorized();
        $this->deleteJson('/api/push-subscription', $body)->assertUnauthorized();
        $this->as($this->tutor)->putJson('/api/push-subscription', ['keys' => ['p256dh' => 'x', 'auth' => 'y']] + $body)
            ->assertJsonValidationErrors(['keys.p256dh', 'keys.auth']);
        $this->getJson('/api/runtime')->assertJsonPath('result.push_public_key', config('services.vapid.public_key'))
            ->assertDontSee(config('services.vapid.private_key'));

        $this->subscribe($this->tutor);
        config()->set('services.vapid.private_key', '');
        $this->getJson('/api/runtime')->assertJsonPath('result.push_public_key', null);
        $this->putJson('/api/push-subscription', $body)->assertNotFound();
        $this->offer();
        $this->assertCount(0, $this->sent);
    }

    private function as(User $user): static
    {
        return $this->actingAs($user, 'api');
    }

    private function endpoint(string $device = 'a'): string
    {
        return "https://fcm.googleapis.com/fcm/send/$device";
    }

    /** @return array{p256dh: string, auth: string} */
    private function keys(): array
    {
        return ['p256dh' => VAPID::createVapidKeys()['publicKey'], 'auth' => rtrim(strtr(base64_encode(random_bytes(16)), '+/', '-_'), '=')];
    }

    private function subscribe(User $user, string $device = 'a'): void
    {
        $this->as($user)->putJson('/api/push-subscription', ['endpoint' => $this->endpoint($device), 'keys' => $this->keys()])->assertOk();
    }

    private function offer(string $message = 'Posso ajudar'): string
    {
        $this->pet->helpRequests()->create(['type' => 'FOOD', 'description' => 'x']);
        $id = $this->as($this->helper)->postJson('/api/pets/luna/help/offers', ['message' => $message])->assertCreated()->json('result.conversation_id');

        return "/api/conversations/$id/messages";
    }
}
