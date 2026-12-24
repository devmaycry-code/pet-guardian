<?php

use App\Http\Controllers\Api\AdminController;
use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\ConversationController;
use App\Http\Controllers\Api\DonationController;
use App\Http\Controllers\Api\EmailConfirmationController;
use App\Http\Controllers\Api\HelpController;
use App\Http\Controllers\Api\NeedController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrganizationController;
use App\Http\Controllers\Api\PasswordController;
use App\Http\Controllers\Api\PetController;
use App\Http\Controllers\Api\PetFollowController;
use App\Http\Controllers\Api\PushSubscriptionController;
use App\Http\Controllers\Api\ReportController;
use App\Http\Controllers\Api\ResponsibleProfileController;
use App\Http\Controllers\Api\RuntimeController;
use App\Http\Controllers\Api\SponsorshipController;
use App\Http\Controllers\Api\StripeWebhookController;
use App\Http\Controllers\Api\TimelineCommentController;
use App\Http\Controllers\Api\TimelineController;
use App\Http\Controllers\Api\TimelineLikeController;
use App\Http\Controllers\Api\TransparencyController;
use App\Http\Middleware\EnsureEmailConfirmed;
use App\Http\Middleware\EnsureNotRestricted;
use App\Http\Middleware\EnsurePaymentsEnabled;
use Illuminate\Support\Facades\Route;

Route::prefix('auth')->group(function (): void {
    Route::post('register', [AuthController::class, 'register'])->middleware('throttle:auth');
    Route::post('login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::get('google', [AuthController::class, 'googleOptions'])->middleware('throttle:60,1');
    Route::post('google', [AuthController::class, 'google'])->middleware('throttle:auth');
    Route::post('refresh', [AuthController::class, 'refresh'])->middleware('throttle:auth');

    Route::post('password/forgot', [PasswordController::class, 'forgot'])->middleware(['throttle:auth', 'throttle:forgot-password']);
    Route::post('password/reset', [PasswordController::class, 'reset'])->middleware('throttle:auth');

    // These work without a login: the link may be opened on another device.
    Route::post('email/verify/{id}/{hash}', [EmailConfirmationController::class, 'verify'])
        ->middleware('throttle:auth')
        ->name('email.verify');
    Route::post('email/change/{id}/{hash}', [EmailConfirmationController::class, 'change'])
        ->middleware('throttle:auth')
        ->name('email.change');

    Route::middleware('auth:api')->group(function (): void {
        Route::post('email/resend', [EmailConfirmationController::class, 'resend'])->middleware('throttle:confirm-email');
        Route::post('email/change', [EmailConfirmationController::class, 'requestChange'])->middleware('throttle:account');
        Route::patch('password', [PasswordController::class, 'update'])->middleware('throttle:account');
        Route::delete('account', [AuthController::class, 'destroy'])->middleware('throttle:account');
        Route::get('me', [AuthController::class, 'me']);
        Route::post('logout', [AuthController::class, 'logout']);
    });
});

Route::get('pets', [PetController::class, 'index']);
Route::get('pets/{pet:slug}', [PetController::class, 'show']);
Route::get('pets/{pet:slug}/timeline', [TimelineController::class, 'index']);
Route::get('timeline/{post}/comments', [TimelineCommentController::class, 'index']);
Route::get('organizations', [OrganizationController::class, 'index']);
Route::get('organizations/{organization:slug}', [OrganizationController::class, 'show']);
Route::get('runtime', [RuntimeController::class, 'index']);
Route::get('docs/openapi.yaml', fn () => response()->file(base_path('docs/openapi.yaml')));

Route::middleware(EnsurePaymentsEnabled::class)->group(function (): void {
    Route::get('pets/{pet:slug}/needs', [NeedController::class, 'index']);
    Route::get('pets/{pet:slug}/transparency', [TransparencyController::class, 'byPet']);
    Route::get('transparency', [TransparencyController::class, 'index']);
    Route::get('transparency/summary', [TransparencyController::class, 'summary']);
    Route::post('webhooks/stripe', [StripeWebhookController::class, 'handle']);

    Route::middleware('auth:api')->group(function (): void {
        Route::post('pets/{pet:slug}/needs', [NeedController::class, 'store']);
        Route::post('donations', [DonationController::class, 'store']);
        Route::post('donations/simulate', [DonationController::class, 'simulate']);
        Route::get('donations/my', [DonationController::class, 'my']);
        Route::post('sponsorships', [SponsorshipController::class, 'store']);
        Route::post('sponsorships/checkout', [SponsorshipController::class, 'checkout']);
        Route::get('sponsorships/my', [SponsorshipController::class, 'my']);
        Route::patch('sponsorships/{sponsorship}/pause', [SponsorshipController::class, 'pause']);
        Route::patch('sponsorships/{sponsorship}/resume', [SponsorshipController::class, 'resume']);
        Route::patch('sponsorships/{sponsorship}/cancel', [SponsorshipController::class, 'cancel']);
    });
});

Route::prefix('admin')->middleware(['auth:api', 'can:admin'])->group(function (): void {
    Route::get('overview', [AdminController::class, 'overview']);
    Route::get('users', [AdminController::class, 'users']);
    Route::get('organizations', [AdminController::class, 'organizations']);
    Route::patch('organizations/{organization}/verification', [AdminController::class, 'verifyOrganization']);
    Route::get('temporary-homes', [AdminController::class, 'temporaryHomes']);
    Route::patch('temporary-homes/{temporaryHome}/verification', [AdminController::class, 'verifyTemporaryHome']);
    Route::patch('pets/{pet}/visibility', [AdminController::class, 'petVisibility']);
    Route::patch('users/{user}/restriction', [AdminController::class, 'restriction']);
    Route::get('reports', [AdminController::class, 'reports']);
    Route::patch('reports/{report}', [AdminController::class, 'updateReport']);
});

Route::middleware('auth:api')->group(function (): void {
    Route::middleware(EnsureEmailConfirmed::class)->group(function (): void {
        Route::post('organizations', [ResponsibleProfileController::class, 'storeOrganization']);
        Route::post('temporary-homes', [ResponsibleProfileController::class, 'storeTemporaryHome']);
        Route::post('pets', [PetController::class, 'store'])->middleware('throttle:new-pets');
        Route::put('pets/{pet:slug}', [PetController::class, 'update']);
        Route::post('pets/{pet:slug}/help', [HelpController::class, 'store']);
        Route::post('pets/{pet:slug}/timeline', [TimelineController::class, 'store']);

        Route::middleware(EnsureNotRestricted::class)->group(function (): void {
            Route::post('pets/{pet:slug}/help/offers', [HelpController::class, 'offer'])->middleware('throttle:help-offers');
            Route::post('conversations/{offer}/messages', [ConversationController::class, 'send'])->middleware('throttle:messages');
            Route::post('timeline/{post}/comments', [TimelineCommentController::class, 'store'])->middleware('throttle:comments');
        });

        Route::post('reports', [ReportController::class, 'store']);
    });

    Route::delete('pets/{pet:slug}', [PetController::class, 'destroy']);
    Route::delete('pets/{pet:slug}/help', [HelpController::class, 'destroy']);
    Route::post('pets/{pet:slug}/follow', [PetFollowController::class, 'store']);
    Route::delete('pets/{pet:slug}/follow', [PetFollowController::class, 'destroy']);
    Route::get('feed', [TimelineController::class, 'feed']);
    Route::delete('timeline/{post}', [TimelineController::class, 'destroy']);
    Route::post('timeline/{post}/like', [TimelineLikeController::class, 'store']);
    Route::delete('timeline/{post}/like', [TimelineLikeController::class, 'destroy']);
    Route::delete('comments/{comment}', [TimelineCommentController::class, 'destroy']);
    Route::get('conversations', [ConversationController::class, 'index']);
    Route::get('conversations/{offer}', [ConversationController::class, 'show']);
    Route::get('conversations/{offer}/messages', [ConversationController::class, 'messages']);
    Route::post('conversations/{offer}/read', [ConversationController::class, 'read']);
    Route::put('conversations/{offer}/block', [ConversationController::class, 'block']);
    Route::delete('conversations/{offer}/block', [ConversationController::class, 'unblock']);
    Route::get('notifications', [NotificationController::class, 'index']);
    Route::get('notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('notifications/read', [NotificationController::class, 'read']);
    Route::patch('notifications/preferences', [NotificationController::class, 'preferences']);
    Route::put('push-subscription', [PushSubscriptionController::class, 'update'])->middleware('throttle:30,1');
    Route::delete('push-subscription', [PushSubscriptionController::class, 'destroy']);
    Route::get('reports/my', [ReportController::class, 'my']);
});
