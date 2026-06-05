<?php

namespace App\Http\Controllers;

use App\Models\Player;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PlayerController extends Controller
{
    public function index(Request $request): Response
    {
        return Inertia::render('players/index', [
            'players' => $request->user()->players()
                ->withCount('vods')
                ->orderBy('name')
                ->get(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'handle' => ['nullable', 'string', 'max:255'],
            'primary_game' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
        ]);

        Player::create([
            ...$validated,
            'user_id' => $request->user()->id,
            'primary_game' => $validated['primary_game'] ?? 'league_of_legends',
        ]);

        return back();
    }
}
