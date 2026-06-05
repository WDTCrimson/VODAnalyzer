<?php

namespace App\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Inertia\Inertia;
use Inertia\Response;

class OnboardingController extends Controller
{
    public function show(Request $request): Response
    {
        $user = $request->user();

        if (! $user->isStudent() || $user->onboarded_at) {
            return redirect()->route('dashboard');
        }

        return Inertia::render('onboarding');
    }

    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();

        if (! $user->isStudent() || $user->onboarded_at) {
            return redirect()->route('dashboard');
        }

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user->update([
            'password' => Hash::make($validated['password']),
            'onboarded_at' => now(),
        ]);

        return redirect()->route('dashboard');
    }
}
