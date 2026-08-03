<?php

namespace App\Http\Controllers;

use App\Models\Annotation;
use App\Models\Timestamp;
use App\Models\Vod;
use App\Support\Strategy\StrategyPayloadValidator;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;

class AnnotationController extends Controller
{
    public function store(
        Request $request,
        Vod $vod,
        StrategyPayloadValidator $strategyPayloadValidator,
    ): RedirectResponse {
        $this->authorizeOwner($request, $vod);

        $validated = $request->validate([
            'timestamp_id' => ['nullable', 'integer', 'exists:timestamps,id'],
            'type' => ['nullable', 'string', 'max:64'],
            'frame_time_seconds' => ['nullable', 'numeric', 'min:0'],
            'payload' => ['required', 'array'],
        ]);

        if ($validated['timestamp_id'] ?? null) {
            abort_unless(Timestamp::whereKey($validated['timestamp_id'])->where('vod_id', $vod->id)->exists(), 404);
        }

        if (($validated['type'] ?? 'drawing') === 'strategy') {
            $strategyPayloadValidator->validate($vod, $validated['payload']);
        }

        $vod->annotations()->create([
            ...$validated,
            'user_id' => $request->user()->id,
            'type' => $validated['type'] ?? 'drawing',
        ]);

        return back();
    }

    public function update(
        Request $request,
        Vod $vod,
        Annotation $annotation,
        StrategyPayloadValidator $strategyPayloadValidator,
    ): RedirectResponse {
        $this->authorizeOwner($request, $vod);
        abort_unless($annotation->vod_id === $vod->id, 404);

        $validated = $request->validate([
            'payload' => ['required', 'array'],
            'frame_time_seconds' => ['nullable', 'numeric', 'min:0'],
        ]);

        if ($annotation->type === 'strategy') {
            $strategyPayloadValidator->validate($vod, $validated['payload']);
        }

        $annotation->update($validated);

        return back();
    }

    public function destroy(Request $request, Vod $vod, Annotation $annotation): RedirectResponse
    {
        $this->authorizeOwner($request, $vod);
        abort_unless($annotation->vod_id === $vod->id, 404);

        $annotation->delete();

        return back();
    }

    private function authorizeOwner(Request $request, Vod $vod): void
    {
        $user = $request->user();
        $isOwner = $vod->user_id === $user->id;
        $isCoachOfOwner = $user->isCoach() && $vod->user?->coach_id === $user->id;

        abort_unless($isOwner || $isCoachOfOwner, 403);
    }
}
