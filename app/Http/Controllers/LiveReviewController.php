<?php

namespace App\Http\Controllers;

use App\Events\ChatMessageSent;
use App\Events\CursorMoved;
use App\Events\DrawingStroke;
use App\Events\LiveSessionEnded;
use App\Events\LiveSessionStarted;
use App\Events\PlaybackSync;
use App\Models\Vod;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;

class LiveReviewController extends Controller
{
    public function start(Request $request, Vod $vod): JsonResponse
    {
        $this->authorizeCoach($request, $vod);

        $session = $vod->reviewSession;

        if ($session) {
            $session->update([
                'is_live' => true,
                'live_started_at' => now(),
                'live_vod_id' => $vod->id,
            ]);
        }

        broadcast(new LiveSessionStarted(
            vodId: $vod->id,
            sessionId: $session?->id ?? 0,
            coachName: $request->user()->name,
        ))->toOthers();

        return response()->json(['is_live' => true]);
    }

    public function end(Request $request, Vod $vod): JsonResponse
    {
        $this->authorizeCoach($request, $vod);

        $session = $vod->reviewSession;

        if ($session) {
            $session->update(['is_live' => false, 'live_started_at' => null]);
        }

        broadcast(new LiveSessionEnded(vodId: $vod->id))->toOthers();

        return response()->json(['is_live' => false]);
    }

    public function syncPlayback(Request $request, Vod $vod): Response
    {
        $this->authorizeCoach($request, $vod);

        $validated = $request->validate([
            'current_time' => ['required', 'numeric', 'min:0'],
            'is_playing' => ['required', 'boolean'],
        ]);

        broadcast(new PlaybackSync(
            vodId: $vod->id,
            currentTime: (float) $validated['current_time'],
            isPlaying: (bool) $validated['is_playing'],
        ))->toOthers();

        return response()->noContent();
    }

    public function syncDrawing(Request $request, Vod $vod): Response
    {
        $this->authorizeCoach($request, $vod);

        $validated = $request->validate([
            'tool' => ['required', 'string', 'in:draw,arrow,laser'],
            'points' => ['required', 'array'],
            'points.*.x' => ['required', 'numeric'],
            'points.*.y' => ['required', 'numeric'],
            'color' => ['required', 'string'],
            'width' => ['required', 'integer', 'min:1', 'max:20'],
            'is_final' => ['required', 'boolean'],
            'stroke_id' => ['required', 'integer'],
        ]);

        broadcast(new DrawingStroke(
            vodId: $vod->id,
            tool: $validated['tool'],
            points: $validated['points'],
            color: $validated['color'],
            width: $validated['width'],
            isFinal: (bool) $validated['is_final'],
            strokeId: $validated['stroke_id'],
        ))->toOthers();

        return response()->noContent();
    }

    public function syncCursor(Request $request, Vod $vod): Response
    {
        $this->authorizeCoach($request, $vod);

        $validated = $request->validate([
            'x' => ['required', 'numeric', 'min:0', 'max:1'],
            'y' => ['required', 'numeric', 'min:0', 'max:1'],
        ]);

        broadcast(new CursorMoved(
            vodId: $vod->id,
            x: (float) $validated['x'],
            y: (float) $validated['y'],
            userId: $request->user()->id,
            userName: $request->user()->name,
        ))->toOthers();

        return response()->noContent();
    }

    public function chat(Request $request, Vod $vod): Response
    {
        $this->authorizeAccess($request, $vod);

        $validated = $request->validate([
            'message' => ['required', 'string', 'max:500'],
        ]);

        broadcast(new ChatMessageSent(
            vodId: $vod->id,
            userId: $request->user()->id,
            userName: $request->user()->name,
            message: $validated['message'],
            sentAt: now()->toIso8601String(),
        ))->toOthers();

        return response()->noContent();
    }

    private function authorizeCoach(Request $request, Vod $vod): void
    {
        $user = $request->user();
        $isOwner = $vod->user_id === $user->id;
        $isCoachOfOwner = $user->isCoach() && $vod->user?->coach_id === $user->id;

        abort_unless($isOwner || $isCoachOfOwner, 403);
    }

    private function authorizeAccess(Request $request, Vod $vod): void
    {
        $user = $request->user();
        $isOwner = $vod->user_id === $user->id;
        $isMember = $vod->review_session_id
            ? $user->reviewSessionsAsMember()->whereKey($vod->review_session_id)->exists()
            : false;
        $isCoachOfOwner = $user->isCoach() && $vod->user?->coach_id === $user->id;
        $isStudentOfOwner = $user->isStudent() && $vod->user_id === $user->coach_id;

        abort_unless($isOwner || $isMember || $isCoachOfOwner || $isStudentOfOwner, 403);
    }
}
