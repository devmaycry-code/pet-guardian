<?php

namespace App\Console\Commands;

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Console\Command;

class PromoteAdminCommand extends Command
{
    protected $signature = 'admin:promote {email : E-mail de uma conta ja cadastrada}';

    protected $description = 'Grant the admin role to an existing user.';

    public function handle(): int
    {
        $user = User::query()->where('email', $this->argument('email'))->first();

        if (! $user) {
            $this->error('User not found.');

            return self::FAILURE;
        }

        $user->update(['role' => UserRole::ADMIN]);
        $this->info("{$user->email} is now an admin.");

        return self::SUCCESS;
    }
}
