<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'google' => [
        'client_id' => env('GOOGLE_CLIENT_ID'),
    ],

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'stripe' => [
        'secret' => env('STRIPE_SECRET'),
        'webhook_secret' => env('STRIPE_WEBHOOK_SECRET'),
        'currency' => env('STRIPE_CURRENCY', 'brl'),
        'checkout_success_url' => env('STRIPE_CHECKOUT_SUCCESS_URL', 'http://localhost:5173/supports?checkout=success'),
        'checkout_cancel_url' => env('STRIPE_CHECKOUT_CANCEL_URL', 'http://localhost:5173/supports?checkout=cancelled'),
    ],

    // Keys that identify this site to the push services of the browsers. Empty turns push off.
    'vapid' => [
        'subject' => env('VAPID_SUBJECT') ?: env('FRONTEND_URL', 'http://localhost:5173'),
        'public_key' => env('VAPID_PUBLIC_KEY'),
        'private_key' => env('VAPID_PRIVATE_KEY'),
    ],

    // The app does not handle money; the payment code stays available but switched off.
    'payments' => [
        'enabled' => env('PAYMENTS_ENABLED', false),
        'simulation_enabled' => env('PAYMENT_SIMULATION_ENABLED', false),
    ],

];
