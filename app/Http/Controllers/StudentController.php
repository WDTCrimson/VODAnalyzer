<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

class StudentController extends Controller
{
    public function store(Request $request): RedirectResponse
    {
        $coach = $request->user();

        if (! $coach->isCoach()) {
            abort(403);
        }

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        $password = $validated['password'] ?? Str::random(12);

        $student = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($password),
            'role' => 'student',
            'coach_id' => $coach->id,
        ]);

        $coach->players()->firstOrCreate(
            ['name' => $student->name],
            [
                'handle' => null,
                'primary_game' => 'league_of_legends',
                'notes' => "Student account: {$student->email}",
            ],
        );

        return back()->with('success', "Student account created for {$student->name}.");
    }

    public function resetPassword(Request $request, User $student): RedirectResponse
    {
        $coach = $request->user();

        abort_unless($coach->isCoach() && $student->coach_id === $coach->id && $student->isStudent(), 403);

        $validated = $request->validate([
            'password' => ['required', 'string', 'min:8'],
        ]);

        $student->update([
            'password' => Hash::make($validated['password']),
            'onboarded_at' => null,
        ]);

        return back()->with('success', "Password reset for {$student->name}.");
    }

    public function destroy(Request $request, User $student): RedirectResponse
    {
        $coach = $request->user();

        abort_unless($coach->isCoach() && $student->coach_id === $coach->id && $student->isStudent(), 403);

        $name = $student->name;
        $student->delete();

        return back()->with('success', "Student account deleted for {$name}.");
    }
}
