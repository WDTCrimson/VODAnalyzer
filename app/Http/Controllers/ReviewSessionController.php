<?php

namespace App\Http\Controllers;

use App\Models\ReviewSession;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class ReviewSessionController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'player_id' => ['nullable', 'integer', 'exists:players,id'],
            'game' => ['nullable', 'string', 'max:255'],
            'invited_emails' => ['nullable', 'array'],
            'invited_emails.*' => ['email', 'max:255'],
        ]);

        if (($validated['player_id'] ?? null) && ! $request->user()->players()->whereKey($validated['player_id'])->exists()) {
            abort(403);
        }

        $session = ReviewSession::create([
            ...$validated,
            'user_id' => $request->user()->id,
            'game' => $validated['game'] ?? 'league_of_legends',
        ]);

        $session->members()->attach($request->user()->id, ['role' => 'owner']);

        return back();
    }
}
