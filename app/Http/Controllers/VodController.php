<?php

namespace App\Http\Controllers;

use App\Jobs\DownloadYouTubeVod;
use App\Models\GameAsset;
use App\Models\Player;
use App\Models\ReviewSession;
use App\Models\Timestamp;
use App\Models\Vod;
use App\Models\VodAsset;
use App\Models\VodShare;
use App\Support\Strategy\StrategyPayloadValidator;
use App\Support\Vod\MediaMetadata;
use App\Support\Vod\YouTubeUrl;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class VodController extends Controller
{
    public function index(Request $request): Response
    {
        $user = $request->user();
        $page = $request->route()->getName() === 'dashboard' ? 'dashboard' : 'vods/index';

        if ($user->isCoach()) {
            $vodQueryIds = array_merge(
                [$user->id],
                $user->students()->pluck('id')->all(),
            );
        } else {
            $vodQueryIds = [$user->id];
        }

        $vodsQuery = Vod::whereIn('user_id', $vodQueryIds)
            ->when($user->isStudent(), function ($query) use ($user) {
                $sharedVodIds = VodShare::where('student_id', $user->id)->pluck('vod_id');
                $query->orWhereIn('id', $sharedVodIds);
            })
            ->with(['player:id,name,handle', 'reviewSession:id,title', 'user:id,name', 'sharedWithStudents:id,name'])
            ->withCount('timestamps')
            ->latest()
            ->get()
            ->map(fn (Vod $vod) => $this->vodSummary($vod));

        $recentTimestamps = Timestamp::whereIn('vod_id', Vod::whereIn('user_id', $vodQueryIds)
            ->when($user->isStudent(), function ($query) use ($user) {
                $sharedVodIds = VodShare::where('student_id', $user->id)->pluck('vod_id');
                $query->orWhereIn('id', $sharedVodIds);
            })
            ->select('id'))
            ->with(['vod:id,title,player_id,user_id', 'vod.player:id,name', 'vod.user:id,name'])
            ->latest()
            ->limit(50)
            ->get()
            ->map(fn (Timestamp $ts) => [
                'id' => $ts->id,
                'label' => $ts->label,
                'notes' => $ts->notes,
                'time_seconds' => (float) $ts->time_seconds,
                'tags' => $ts->tags ?? [],
                'color' => $ts->color,
                'vod_id' => $ts->vod_id,
                'vod_title' => $ts->vod?->title,
                'player_name' => $ts->vod?->player?->name,
                'user_name' => $ts->vod?->user?->name,
                'created_at' => $ts->created_at?->toISOString(),
            ]);

        $tagCounts = [];
        foreach ($recentTimestamps as $ts) {
            foreach ($ts['tags'] as $tag) {
                $tagCounts[$tag] = ($tagCounts[$tag] ?? 0) + 1;
            }
        }

        $playerQueryIds = [$user->id];
        if ($user->isCoach()) {
            $playerQueryIds = array_merge(
                $playerQueryIds,
                $user->students()->pluck('id')->all(),
            );
        } elseif ($user->isStudent() && $user->coach_id) {
            $playerQueryIds[] = $user->coach_id;
        }

        return Inertia::render($page, [
            'students' => $user->isCoach()
                ? $user->students()->orderBy('name')->get(['id', 'name', 'email'])
                : [],
            'players' => Player::whereIn('user_id', $playerQueryIds)
                ->withCount('vods')
                ->orderBy('name')
                ->get(),
            'sessions' => $user->isCoach()
                ? $user->reviewSessions()
                    ->with('player:id,name,handle')
                    ->latest()
                    ->get()
                : $user->reviewSessionsAsMember()
                    ->with('player:id,name,handle')
                    ->latest()
                    ->get(),
            'vods' => $vodsQuery,
            'timestamps' => $recentTimestamps,
            'tagCounts' => $tagCounts,
            'latestLeagueVersion' => GameAsset::where('game', 'league_of_legends')->latest('version')->value('version'),
        ]);
    }

    public function store(Request $request, MediaMetadata $metadata): RedirectResponse
    {
        if ($request->filled('youtube_url')) {
            $request->merge([
                'youtube_url' => YouTubeUrl::normalize($request->string('youtube_url')->toString()),
            ]);
        }

        $validated = $request->validate([
            'title' => ['required', 'string', 'max:255'],
            'source_type' => ['required', Rule::in([Vod::SOURCE_LOCAL, Vod::SOURCE_YOUTUBE_EMBED, Vod::SOURCE_YOUTUBE_DOWNLOAD])],
            'game' => ['required', 'string', Rule::in(Vod::SUPPORTED_GAMES)],
            'player_id' => ['nullable', 'integer', 'exists:players,id'],
            'player_name' => ['nullable', 'string', 'max:255'],
            'review_session_id' => ['nullable', 'integer', 'exists:review_sessions,id'],
            'video' => [
                Rule::excludeIf($request->input('source_type') !== Vod::SOURCE_LOCAL),
                'required',
                'file',
                'mimes:mp4,mov,webm,mkv',
                'max:20971520',
            ],
            'youtube_url' => [
                Rule::excludeIf(! in_array($request->input('source_type'), [Vod::SOURCE_YOUTUBE_EMBED, Vod::SOURCE_YOUTUBE_DOWNLOAD], true)),
                'required',
                'string',
                'max:2000',
            ],
        ]);

        $player = $this->resolvePlayer($request, $validated);
        $session = $this->resolveSession($request, $validated);
        $game = $validated['game'];

        if ($validated['source_type'] === Vod::SOURCE_LOCAL) {
            $vod = $this->storeLocalVod($request, $metadata, $validated, $player, $session, $game);
        } else {
            $vod = $this->storeYouTubeVod($request, $validated, $player, $session, $game);
        }

        if ($vod->source_type === Vod::SOURCE_YOUTUBE_DOWNLOAD) {
            DownloadYouTubeVod::dispatch($vod->id);
        }

        return to_route('vods.show', $vod);
    }

    private function storeLocalVod(Request $request, MediaMetadata $metadata, array $validated, ?Player $player, ?ReviewSession $session, string $game): Vod
    {
        $file = $request->file('video');
        $uuid = (string) Str::uuid();
        $extension = $file->getClientOriginalExtension() ?: 'mp4';
        $path = $file->storeAs('vods/'.$request->user()->id.'/'.$uuid, 'source.'.$extension, 'local');
        $absolutePath = Storage::disk('local')->path($path);
        $probe = $metadata->probe($absolutePath);
        $thumbnailPath = $metadata->createThumbnail($absolutePath, 'vods/'.$request->user()->id.'/'.$uuid.'/thumbnail.jpg');

        $vod = Vod::create([
            'user_id' => $request->user()->id,
            'player_id' => $player?->id,
            'review_session_id' => $session?->id,
            'game' => $game,
            'title' => $validated['title'],
            'source_type' => Vod::SOURCE_LOCAL,
            'status' => Vod::STATUS_READY,
            'storage_path' => $path,
            'thumbnail_path' => $thumbnailPath,
            'mime_type' => $file->getMimeType(),
            'duration_seconds' => $metadata->durationFromProbe($probe),
            'metadata' => ['probe' => $probe],
            'imported_at' => now(),
        ]);

        VodAsset::create([
            'vod_id' => $vod->id,
            'kind' => 'source',
            'path' => $path,
            'mime_type' => $file->getMimeType(),
            'size_bytes' => $file->getSize(),
            'metadata' => ['original_name' => $file->getClientOriginalName()],
        ]);

        return $vod;
    }

    private function storeYouTubeVod(Request $request, array $validated, ?Player $player, ?ReviewSession $session, string $game): Vod
    {
        $url = $validated['youtube_url'];
        $videoId = YouTubeUrl::videoId($url);

        if (! $videoId) {
            throw ValidationException::withMessages([
                'youtube_url' => 'The YouTube URL must point to a video.',
            ]);
        }

        return Vod::create([
            'user_id' => $request->user()->id,
            'player_id' => $player?->id,
            'review_session_id' => $session?->id,
            'game' => $game,
            'title' => $validated['title'],
            'source_type' => $validated['source_type'],
            'status' => $validated['source_type'] === Vod::SOURCE_YOUTUBE_DOWNLOAD ? Vod::STATUS_PROCESSING : Vod::STATUS_READY,
            'external_url' => $url,
            'external_id' => $videoId,
            'thumbnail_path' => null,
            'metadata' => ['youtube_start_seconds' => YouTubeUrl::timestampSeconds($url)],
            'imported_at' => $validated['source_type'] === Vod::SOURCE_YOUTUBE_EMBED ? now() : null,
        ]);
    }

    private function resolvePlayer(Request $request, array $validated): ?Player
    {
        if ($validated['player_id'] ?? null) {
            return $request->user()->players()->whereKey($validated['player_id'])->firstOrFail();
        }

        if ($validated['player_name'] ?? null) {
            return Player::firstOrCreate(
                ['user_id' => $request->user()->id, 'name' => $validated['player_name']],
                ['primary_game' => $validated['game']]
            );
        }

        return null;
    }

    private function resolveSession(Request $request, array $validated): ?ReviewSession
    {
        if (! ($validated['review_session_id'] ?? null)) {
            return null;
        }

        return $request->user()->reviewSessions()->whereKey($validated['review_session_id'])->firstOrFail();
    }

    private function vodSummary(Vod $vod): array
    {
        return [
            'id' => $vod->id,
            'title' => $vod->title,
            'game' => $vod->game,
            'source_type' => $vod->source_type,
            'status' => $vod->status,
            'duration_seconds' => $vod->duration_seconds ? (float) $vod->duration_seconds : null,
            'thumbnail_url' => $vod->thumbnail_url,
            'external_url' => $vod->external_url,
            'player' => $vod->player,
            'review_session' => $vod->reviewSession,
            'timestamps_count' => $vod->timestamps_count,
            'created_at' => $vod->created_at?->toISOString(),
            'shared_with' => $vod->relationLoaded('sharedWithStudents')
                ? $vod->sharedWithStudents->map(fn ($s) => ['id' => $s->id, 'name' => $s->name])->all()
                : null,
            'user' => $vod->relationLoaded('user') ? [
                'id' => $vod->user?->id,
                'name' => $vod->user?->name,
            ] : null,
        ];
    }

    public function updateDuration(Request $request, Vod $vod): \Illuminate\Http\Response
    {
        $this->authorizeManage($request, $vod);

        $validated = $request->validate([
            'duration_seconds' => ['required', 'numeric', 'min:1', 'max:86400'],
        ]);

        if (! $vod->duration_seconds) {
            $vod->update(['duration_seconds' => $validated['duration_seconds']]);
        }

        return response()->noContent();
    }

    public function destroy(Request $request, Vod $vod): RedirectResponse
    {
        $this->authorizeManage($request, $vod);

        $paths = collect([
            $vod->storage_path,
            $vod->thumbnail_path,
            ...$vod->assets()->pluck('path')->all(),
        ])->filter()->unique()->values();

        DB::transaction(fn () => $vod->delete());

        $paths->each(fn (string $path) => Storage::disk('local')->delete($path));
        $paths
            ->map(fn (string $path) => dirname($path))
            ->filter(fn (string $directory) => $directory !== '.')
            ->unique()
            ->each(fn (string $directory) => Storage::disk('local')->deleteDirectory($directory));
        Storage::disk('local')->deleteDirectory('vods/'.$vod->user_id.'/'.$vod->id);

        return to_route('vods.index');
    }

    public function share(Request $request, Vod $vod): RedirectResponse
    {
        $this->authorizeManage($request, $vod);

        $validated = $request->validate([
            'student_ids' => ['required', 'array'],
            'student_ids.*' => ['integer', 'exists:users,id'],
        ]);

        $vod->sharedWithStudents()->sync($validated['student_ids']);

        return back();
    }

    public function storeStrategy(
        Request $request,
        Vod $vod,
        StrategyPayloadValidator $strategyPayloadValidator,
    ): RedirectResponse {
        $this->authorizeManage($request, $vod);

        $validated = $request->validate([
            'time_seconds' => ['required', 'numeric', 'min:0'],
            'payload' => ['required', 'array'],
        ]);

        $strategyPayloadValidator->validate($vod, $validated['payload']);

        $timestamp = $vod->timestamps()->create([
            'user_id' => $request->user()->id,
            'label' => 'Strategy',
            'notes' => '',
            'time_seconds' => $validated['time_seconds'],
            'tags' => [],
            'color' => '#fb2c4d',
        ]);

        $vod->annotations()->create([
            'user_id' => $request->user()->id,
            'timestamp_id' => $timestamp->id,
            'type' => 'strategy',
            'frame_time_seconds' => null,
            'payload' => $validated['payload'],
        ]);

        return back();
    }

    private function authorizeManage(Request $request, Vod $vod): void
    {
        $isOwner = $request->user()->id === $vod->user_id;
        $isCoachOfOwner = $request->user()->isCoach()
            && $vod->user?->coach_id === $request->user()->id;

        abort_unless($isOwner || $isCoachOfOwner, 403);
    }
}
