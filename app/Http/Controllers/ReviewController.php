<?php

namespace App\Http\Controllers;

use App\Models\GameAsset;
use App\Models\Vod;
use App\Support\Vod\YouTubeUrl;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReviewController extends Controller
{
    public function show(Request $request, Vod $vod): Response
    {
        $this->authorizeAccess($request, $vod);

        $vod->update(['last_reviewed_at' => now()]);

        return Inertia::render('vods/show', [
            'vod' => [
                'id' => $vod->id,
                'title' => $vod->title,
                'game' => $vod->game,
                'source_type' => $vod->source_type,
                'status' => $vod->status,
                'duration_seconds' => $vod->duration_seconds ? (float) $vod->duration_seconds : null,
                'media_url' => $vod->media_url,
                'embed_url' => $vod->external_id ? YouTubeUrl::embedUrl($vod->external_id, $vod->metadata['youtube_start_seconds'] ?? null) : null,
                'external_id' => $vod->external_id,
                'external_url' => $vod->external_url,
                'thumbnail_url' => $vod->thumbnail_url,
                'metadata' => $vod->metadata,
                'player' => $vod->player,
                'user' => $vod->user ? ['id' => $vod->user->id, 'name' => $vod->user->name] : null,
                'shared_with' => $vod->sharedWithStudents->map(fn ($s) => ['id' => $s->id, 'name' => $s->name])->all(),
                'review_session' => $vod->reviewSession ? [
                    'id' => $vod->reviewSession->id,
                    'title' => $vod->reviewSession->title,
                    'game' => $vod->reviewSession->game,
                    'is_live' => (bool) $vod->reviewSession->is_live,
                    'members' => $vod->reviewSession->load('members:id,name')->members
                        ->map(fn ($m) => ['id' => $m->id, 'name' => $m->name])->all(),
                    'player' => $vod->reviewSession->player
                        ? ['id' => $vod->reviewSession->player->id, 'name' => $vod->reviewSession->player->name]
                        : null,
                ] : null,
            ],
            'timestamps' => $vod->timestamps()
                ->with('annotations')
                ->get()
                ->map(fn ($timestamp) => [
                    'id' => $timestamp->id,
                    'label' => $timestamp->label,
                    'notes' => $timestamp->notes,
                    'time_seconds' => (float) $timestamp->time_seconds,
                    'tags' => $timestamp->tags ?? [],
                    'color' => $timestamp->color,
                    'annotations' => $timestamp->annotations->map(fn ($annotation) => [
                        'id' => $annotation->id,
                        'type' => $annotation->type,
                        'frame_time_seconds' => $annotation->frame_time_seconds ? (float) $annotation->frame_time_seconds : null,
                        'payload' => $annotation->payload,
                    ]),
                ]),
            'gameAssets' => [
                'characters' => $this->assets(
                    $vod->game,
                    $vod->game === Vod::GAME_VALORANT ? 'agent' : 'champion',
                ),
                'maps' => $this->assets($vod->game, 'map'),
                'auxiliary' => $vod->game === Vod::GAME_LEAGUE_OF_LEGENDS
                    ? $this->assets($vod->game, 'summoner_spell')
                    : $this->assets($vod->game, 'ability'),
            ],
            'students' => $request->user()->isCoach()
                ? $request->user()->students()->orderBy('name')->get(['id', 'name', 'email'])
                : [],
        ]);
    }

    private function authorizeAccess(Request $request, Vod $vod): void
    {
        $user = $request->user();
        $isOwner = $vod->user_id === $user->id;
        $isMember = $vod->review_session_id
            ? $user->reviewSessionsAsMember()->whereKey($vod->review_session_id)->exists()
            : false;
        $isCoachOfOwner = $user->isCoach()
            && $vod->user?->coach_id === $user->id;
        $isStudentOfOwner = $user->isStudent()
            && $vod->user_id === $user->coach_id;

        abort_unless($isOwner || $isMember || $isCoachOfOwner || $isStudentOfOwner, 403);
    }

    private function assets(string $game, string $type): array
    {
        $version = GameAsset::where('game', $game)
            ->where('type', $type)
            ->max('version');

        if ($version === null) {
            return [];
        }

        return GameAsset::where('game', $game)
            ->where('type', $type)
            ->where('version', $version)
            ->orderBy('name')
            ->get()
            ->map(fn (GameAsset $asset) => [
                'id' => $asset->id,
                'name' => $asset->name,
                'slug' => $asset->slug,
                'version' => $asset->version,
                'image_url' => $asset->image_url,
                'data' => $asset->data,
            ])
            ->all();
    }
}
