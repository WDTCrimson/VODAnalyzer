<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class SetupAdmin extends Command
{
    protected $signature = 'app:setup-admin
                            {--name= : Display name for the admin user}
                            {--email= : Email address for the admin user}
                            {--password= : Password for the admin user}
                            {--force : Create even if users already exist}';

    protected $description = 'Create the initial admin user for self-hosted deployments';

    public function handle(): int
    {
        if (User::exists() && ! $this->option('force')) {
            $this->warn('Users already exist in the database.');
            $this->warn('Run with --force to recreate the admin user.');

            return self::FAILURE;
        }

        $name = $this->option('name')
            ?? env('ADMIN_NAME', 'Admin');

        $email = $this->option('email')
            ?? env('ADMIN_EMAIL', 'admin@localhost');

        $password = $this->option('password')
            ?? env('ADMIN_PASSWORD');

        if (empty($password)) {
            $password = Str::random(16);
            $generated = true;
        } else {
            $generated = false;
        }

        $user = User::updateOrCreate(
            ['email' => $email],
            [
                'name' => $name,
                'password' => Hash::make($password),
                'email_verified_at' => now(),
            ]
        );

        $this->info('Admin user created successfully.');
        $this->newLine();
        $this->info('Name:     ' . $user->name);
        $this->info('Email:    ' . $user->email);

        if ($generated) {
            $this->newLine();
            $this->warn('A random password was generated because none was provided.');
            $this->warn('Set ADMIN_PASSWORD in your .env file or pass --password to fix this.');
            $this->info('Password: ' . $password);
        }

        $this->newLine();
        $this->info('You can now log in at ' . url('/login'));

        return self::SUCCESS;
    }
}
