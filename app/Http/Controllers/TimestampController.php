<?php

namespace App\Http\Controllers;

use App\Models\Timestamp;
use App\Models\Vod;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class TimestampController extends Controller
{
    public function store(Request $request, Vod $vod): RedirectResponse
    {
        $this->authorizeOwner($request, $vod);

        $validated = $this->validateTimestamp($request);

        $vod->timestamps()->create([
            ...$validated,
            'user_id' => $request->user()->id,
            'tags' => $this->normalizeTags($validated['tags'] ?? []),
        ]);

        return back();
    }

    public function update(Request $request, Vod $vod, Timestamp $timestamp): RedirectResponse
    {
        $this->authorizeOwner($request, $vod);
        abort_unless($timestamp->vod_id === $vod->id, 404);

        $validated = $this->validateTimestamp($request);

        $timestamp->update([
            ...$validated,
            'tags' => $this->normalizeTags($validated['tags'] ?? []),
        ]);

        return back();
    }

    public function destroy(Request $request, Vod $vod, Timestamp $timestamp): RedirectResponse
    {
        $this->authorizeOwner($request, $vod);
        abort_unless($timestamp->vod_id === $vod->id, 404);

        $timestamp->delete();

        return back();
    }

    private function validateTimestamp(Request $request): array
    {
        return $request->validate([
            'label' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string'],
            'time_seconds' => ['required', 'numeric', 'min:0'],
            'tags' => ['nullable'],
            'color' => ['nullable', 'string', 'max:32'],
        ]);
    }

    private function normalizeTags(mixed $tags): array
    {
        if (is_string($tags)) {
            return collect(explode(',', $tags))->map(fn ($tag) => trim($tag))->filter()->values()->all();
        }

        return is_array($tags) ? array_values(array_filter($tags)) : [];
    }

    private function authorizeOwner(Request $request, Vod $vod): void
    {
        abort_unless($vod->user_id === $request->user()->id, 403);
    }
}
