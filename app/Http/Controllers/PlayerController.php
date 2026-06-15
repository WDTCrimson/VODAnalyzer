<?php

namespace App\Http\Controllers;

use App\Models\Player;
use App\Models\Timestamp;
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
            'students' => $request->user()->isCoach()
                ? $request->user()->students()->orderBy('name')->get(['id', 'name', 'email'])
                : [],
        ]);
    }

    public function show(Request $request, Player $player): Response
    {
        abort_unless($player->user_id === $request->user()->id, 403);

        $player->loadCount(['vods', 'reviewSessions']);

        $vods = $player->vods()
            ->withCount('timestamps')
            ->latest()
            ->take(6)
            ->get([
                'id',
                'player_id',
                'title',
                'game',
                'source_type',
                'status',
                'duration_seconds',
                'thumbnail_path',
                'created_at',
                'last_reviewed_at',
            ]);

        $timestamps = Timestamp::query()
            ->whereHas('vod', fn ($query) => $query->whereKey($vods->pluck('id')))
            ->with('vod:id,title')
            ->latest()
            ->take(8)
            ->get(['id', 'vod_id', 'label', 'notes', 'time_seconds', 'tags', 'created_at']);

        $tagCounts = Timestamp::query()
            ->whereHas('vod', fn ($query) => $query->where('player_id', $player->id))
            ->get('tags')
            ->flatMap(fn (Timestamp $timestamp) => $timestamp->tags ?? [])
            ->countBy()
            ->sortDesc()
            ->take(6)
            ->map(fn (int $count, string $tag) => [
                'tag' => $tag,
                'count' => $count,
            ])
            ->values();

        $sixMonthsAgo = now()->subMonths(5)->startOfMonth();
        $months = collect(range(0, 5))->map(fn ($i) => now()->subMonths(5 - $i)->format('Y-m'));

        $timestampCounts = Timestamp::query()
            ->whereHas('vod', fn ($q) => $q->where('player_id', $player->id))
            ->where('created_at', '>=', $sixMonthsAgo)
            ->get(['created_at'])
            ->groupBy(fn ($t) => $t->created_at->format('Y-m'))
            ->map->count();

        $vodCounts = $player->vods()
            ->where('created_at', '>=', $sixMonthsAgo)
            ->get(['created_at'])
            ->groupBy(fn ($v) => $v->created_at->format('Y-m'))
            ->map->count();

        $activityByMonth = $months->map(fn ($m) => [
            'month' => $m,
            'timestamps' => $timestampCounts->get($m, 0),
            'vods' => $vodCounts->get($m, 0),
        ])->values()->all();

        return Inertia::render('players/show', [
            'player' => $player,
            'vods' => $vods,
            'recentTimestamps' => $timestamps,
            'tagCounts' => $tagCounts,
            'activityByMonth' => $activityByMonth,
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

    public function update(Request $request, Player $player): RedirectResponse
    {
        abort_unless($player->user_id === $request->user()->id, 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'handle' => ['nullable', 'string', 'max:255'],
            'primary_game' => ['nullable', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'strengths' => ['nullable', 'string'],
            'weaknesses' => ['nullable', 'string'],
            'improvement_items' => ['nullable', 'array'],
            'improvement_items.*.title' => ['required_with:improvement_items', 'string', 'max:255'],
            'improvement_items.*.progress' => ['required_with:improvement_items', 'integer', 'min:0', 'max:100'],
            'improvement_items.*.status' => ['required_with:improvement_items', 'string', 'in:todo,in_progress,done'],
            'champion_pool' => ['nullable', 'array'],
            'champion_pool.*.name' => ['required_with:champion_pool', 'string', 'max:255'],
            'champion_pool.*.proficiency' => ['required_with:champion_pool', 'integer', 'min:0', 'max:5'],
            'champion_pool.*.notes' => ['nullable', 'string', 'max:255'],
            'map_pool' => ['nullable', 'array'],
            'map_pool.*.name' => ['required_with:map_pool', 'string', 'max:255'],
            'map_pool.*.proficiency' => ['required_with:map_pool', 'integer', 'min:0', 'max:5'],
            'map_pool.*.notes' => ['nullable', 'string', 'max:255'],
        ]);

        $player->update([
            'name' => $validated['name'],
            'handle' => $validated['handle'] ?? null,
            'primary_game' => $validated['primary_game'] ?? 'league_of_legends',
            'notes' => $validated['notes'] ?? null,
            'strengths' => $validated['strengths'] ?? null,
            'weaknesses' => $validated['weaknesses'] ?? null,
            'improvement_items' => array_values($validated['improvement_items'] ?? []),
            'champion_pool' => array_values($validated['champion_pool'] ?? []),
            'map_pool' => array_values($validated['map_pool'] ?? []),
        ]);

        return back()->with('success', "{$player->name}'s profile was updated.");
    }

    public function storeCoachNote(Request $request, Player $player): RedirectResponse
    {
        abort_unless($player->user_id === $request->user()->id, 403);

        $validated = $request->validate([
            'body' => ['required', 'string'],
            'note_date' => ['nullable', 'date'],
        ]);

        $coachNotes = $player->coach_notes ?? [];
        $coachNotes[] = [
            'body' => $validated['body'],
            'note_date' => $validated['note_date'] ?? today()->toDateString(),
            'created_at' => now()->toISOString(),
        ];

        $player->update(['coach_notes' => $coachNotes]);

        return back()->with('success', 'Coach note added.');
    }
}
