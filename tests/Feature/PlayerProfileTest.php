<?php

use App\Models\Player;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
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
        'improvement_items' => ['Track jungle pathing'],
    ]);

    $this->actingAs($user)
        ->get(route('players.show', $player))
        ->assertOk()
        ->assertInertia(fn (AssertableInertia $page) => $page
            ->component('players/show')
            ->where('player.id', $player->id)
            ->where('player.name', 'Ari')
            ->where('player.improvement_items.0', 'Track jungle pathing')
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
            'improvement_items' => ['Reset timing', 'Objective setup'],
            'champion_pool' => ['Ahri', 'Orianna'],
            'map_pool' => ["Summoner's Rift"],
            'coach_note' => 'Opened profile work.',
        ])
        ->assertRedirect();

    $player->refresh();

    expect($player->handle)->toBe('ari mid')
        ->and($player->strengths)->toBe('Good roam timers.')
        ->and($player->weaknesses)->toBe('Misses slow push resets.')
        ->and($player->improvement_items)->toBe(['Reset timing', 'Objective setup'])
        ->and($player->champion_pool)->toBe(['Ahri', 'Orianna'])
        ->and($player->map_pool)->toBe(["Summoner's Rift"])
        ->and($player->coach_notes[0]['body'])->toBe('Opened profile work.');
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
