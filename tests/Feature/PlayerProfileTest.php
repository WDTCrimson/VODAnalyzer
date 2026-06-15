<?php

use App\Models\Player;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia;

uses(RefreshDatabase::class);

test('a coach can view a player profile hub', function () {
    $user = User::factory()->create();
    $player = Player::create([
        'user_id' => $user->id,
        'name' => 'Ari',
        'handle' => 'ari mid',
        'primary_game' => 'league_of_legends',
        'strengths' => 'Roaming windows',
        'weaknesses' => 'Wave control',
        'improvement_items' => [
            [
                'title' => 'Track jungle pathing',
                'progress' => 25,
                'status' => 'in_progress',
            ],
        ],
    ]);

    $this->actingAs($user)
        ->get(route('players.show', $player))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('players/show')
            ->where('player.id', $player->id)
            ->where('player.name', 'Ari')
            ->where('player.improvement_items.0.title', 'Track jungle pathing')
        );
});

test('a coach can update player profile details', function () {
    $user = User::factory()->create();
    $player = Player::create([
        'user_id' => $user->id,
        'name' => 'Ari',
        'primary_game' => 'league_of_legends',
    ]);

    $this->actingAs($user)
        ->patch(route('players.update', $player), [
            'name' => 'Ari',
            'handle' => 'ari mid',
            'primary_game' => 'league_of_legends',
            'notes' => 'Prefers review after scrims.',
            'strengths' => 'Good roam timers.',
            'weaknesses' => 'Misses slow push resets.',
            'improvement_items' => [
                [
                    'title' => 'Reset timing',
                    'progress' => 40,
                    'status' => 'in_progress',
                ],
                [
                    'title' => 'Objective setup',
                    'progress' => 0,
                    'status' => 'todo',
                ],
            ],
            'champion_pool' => [
                [
                    'name' => 'Ahri',
                    'proficiency' => 4,
                    'notes' => 'Comfort pick',
                ],
                [
                    'name' => 'Orianna',
                    'proficiency' => 3,
                    'notes' => null,
                ],
            ],
            'map_pool' => [
                [
                    'name' => "Summoner's Rift",
                    'proficiency' => 4,
                    'notes' => 'Strong mid-game rotations',
                ],
            ],
        ])
        ->assertRedirect();

    $player->refresh();

    expect($player->handle)->toBe('ari mid')
        ->and($player->strengths)->toBe('Good roam timers.')
        ->and($player->weaknesses)->toBe('Misses slow push resets.')
        ->and($player->improvement_items[0]['title'])->toBe('Reset timing')
        ->and($player->improvement_items[0]['progress'])->toBe(40)
        ->and($player->champion_pool[0]['name'])->toBe('Ahri')
        ->and($player->champion_pool[0]['proficiency'])->toBe(4)
        ->and($player->map_pool[0]['name'])->toBe("Summoner's Rift")
        ->and($player->coach_notes)->toBeNull();
});

test('a coach can add a dated coach note', function () {
    $user = User::factory()->create();
    $player = Player::create([
        'user_id' => $user->id,
        'name' => 'Ari',
        'primary_game' => 'league_of_legends',
    ]);

    $this->actingAs($user)
        ->post(route('players.coach-notes.store', $player), [
            'body' => 'Opened profile work.',
            'note_date' => '2026-01-02',
        ])
        ->assertRedirect();

    $player->refresh();

    expect($player->coach_notes[0]['body'])->toBe('Opened profile work.')
        ->and($player->coach_notes[0]['note_date'])->toBe('2026-01-02');
});

test('players are scoped to their owner', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $player = Player::create([
        'user_id' => $owner->id,
        'name' => 'Private Player',
        'primary_game' => 'league_of_legends',
    ]);

    $this->actingAs($other)
        ->get(route('players.show', $player))
        ->assertForbidden();

    $this->actingAs($other)
        ->patch(route('players.update', $player), [
            'name' => 'Nope',
        ])
        ->assertForbidden();
});

test('creating a student also creates a roster profile', function () {
    $coach = User::factory()->create(['role' => 'coach']);

    $this->actingAs($coach)
        ->post(route('students.store'), [
            'name' => 'New Student',
            'email' => 'student@example.com',
            'password' => 'password',
        ])
        ->assertRedirect();

    expect($coach->students()->where('email', 'student@example.com')->exists())->toBeTrue()
        ->and($coach->players()->where('name', 'New Student')->exists())->toBeTrue();
});

test('a coach can reset their students password', function () {
    $coach = User::factory()->create(['role' => 'coach']);
    $student = User::factory()->create([
        'role' => 'student',
        'coach_id' => $coach->id,
        'onboarded_at' => now(),
    ]);

    $this->actingAs($coach)
        ->post(route('students.password.reset', $student), [
            'password' => 'new-password',
        ])
        ->assertRedirect();

    $student->refresh();

    expect(Hash::check('new-password', $student->password))->toBeTrue()
        ->and($student->onboarded_at)->toBeNull();
});

test('a coach can delete their student account without deleting the roster profile', function () {
    $coach = User::factory()->create(['role' => 'coach']);
    $student = User::factory()->create([
        'role' => 'student',
        'coach_id' => $coach->id,
        'name' => 'Former Student',
    ]);
    $player = Player::create([
        'user_id' => $coach->id,
        'name' => 'Former Student',
        'primary_game' => 'league_of_legends',
    ]);

    $this->actingAs($coach)
        ->delete(route('students.destroy', $student))
        ->assertRedirect();

    expect(User::whereKey($student->id)->exists())->toBeFalse()
        ->and(Player::whereKey($player->id)->exists())->toBeTrue();
});

test('a coach cannot manage another coaches student account', function () {
    $coach = User::factory()->create(['role' => 'coach']);
    $otherCoach = User::factory()->create(['role' => 'coach']);
    $student = User::factory()->create([
        'role' => 'student',
        'coach_id' => $otherCoach->id,
    ]);

    $this->actingAs($coach)
        ->post(route('students.password.reset', $student), [
            'password' => 'new-password',
        ])
        ->assertForbidden();

    $this->actingAs($coach)
        ->delete(route('students.destroy', $student))
        ->assertForbidden();
});
