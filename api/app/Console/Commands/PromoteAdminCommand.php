<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Str;

class PromoteAdminCommand extends Command
{
    protected $signature = 'admin:promote {email : E-mail of an existing account}';

    protected $description = 'Grant the admin role to an existing user.';

    public function handle(): int
    {
        $user = User::query()->where('email', Str::lower($this->argument('email')))->first();

        if (! $user) {
            $this->error('User not found.');

            return self::FAILURE;
        }

        $user->update(['role' => UserRole::ADMIN]);
        $this->info("{$user->email} is now an admin.");

        return self::SUCCESS;
    }
}
