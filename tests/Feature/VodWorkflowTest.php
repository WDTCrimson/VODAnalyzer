<?php

use App\Jobs\DownloadYouTubeVod;
use App\Models\Annotation;
use App\Models\Timestamp;
use App\Models\User;
use App\Models\Vod;
use App\Models\VodAsset;
use App\Support\Vod\MediaMetadata;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('a user can create a player and upload a local vod record', function () {
    Storage::fake('local');
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/vods', [
        'title' => 'Top lane review',
        'source_type' => Vod::SOURCE_LOCAL,
        'player_name' => 'Ari',
        'video' => UploadedFile::fake()->create('match.mp4', 1024, 'video/mp4'),
    ]);

    $vod = Vod::first();

    $response->assertRedirect(route('vods.show', $vod));
    expect($vod)
        ->not->toBeNull()
        ->source_type->toBe(Vod::SOURCE_LOCAL)
        ->status->toBe(Vod::STATUS_READY);
    expect($vod->player->name)->toBe('Ari');
    Storage::disk('local')->assertExists($vod->storage_path);
});

test('a user can create an embed only youtube vod', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post('/vods', [
        'title' => 'YouTube review',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'youtube_url' => 'https://www.youtube.com/watch?v=abc123XYZ99&t=1m20s',
        'video' => null,
    ]);

    $vod = Vod::first();

    $response->assertRedirect(route('vods.show', $vod));
    expect($vod->source_type)->toBe(Vod::SOURCE_YOUTUBE_EMBED)
        ->and($vod->status)->toBe(Vod::STATUS_READY)
        ->and($vod->external_id)->toBe('abc123XYZ99')
        ->and($vod->metadata['youtube_start_seconds'])->toEqual(80.0);
});

test('youtube vod creation accepts common pasted video url variants', function (string $url, string $videoId) {
    $user = User::factory()->create();

    $this->actingAs($user)->post('/vods', [
        'title' => 'YouTube variant',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'youtube_url' => $url,
    ])->assertRedirect();

    expect(Vod::first()->external_id)->toBe($videoId);
})->with([
    'scheme-less watch url' => ['www.youtube.com/watch?v=abc123XYZ99', 'abc123XYZ99'],
    'short url' => ['youtu.be/abc123XYZ99?si=test', 'abc123XYZ99'],
    'shorts url' => ['https://www.youtube.com/shorts/abc123XYZ99', 'abc123XYZ99'],
    'live url' => ['https://www.youtube.com/live/abc123XYZ99?si=test', 'abc123XYZ99'],
    'embed url' => ['https://www.youtube.com/embed/abc123XYZ99', 'abc123XYZ99'],
]);

test('a youtube download vod queues an import job', function () {
    Queue::fake();
    $user = User::factory()->create();

    $this->actingAs($user)->post('/vods', [
        'title' => 'Downloaded YouTube review',
        'source_type' => Vod::SOURCE_YOUTUBE_DOWNLOAD,
        'youtube_url' => 'https://youtu.be/abc123XYZ99',
    ]);

    $vod = Vod::first();

    expect($vod->status)->toBe(Vod::STATUS_PROCESSING);
    Queue::assertPushed(DownloadYouTubeVod::class, fn (DownloadYouTubeVod $job) => $job->vodId === $vod->id);
});

test('invalid youtube vod urls return form validation', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->from('/vods')->post('/vods', [
        'title' => 'Bad YouTube review',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'youtube_url' => 'https://www.youtube.com/@some-channel',
    ])->assertRedirect('/vods')
        ->assertSessionHasErrors('youtube_url');
});

test('timestamps and annotations are scoped to the owner vod', function () {
    $user = User::factory()->create();
    $vod = Vod::create([
        'user_id' => $user->id,
        'title' => 'Review',
        'game' => 'league_of_legends',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'status' => Vod::STATUS_READY,
        'external_url' => 'https://youtu.be/abc123XYZ99',
        'external_id' => 'abc123XYZ99',
    ]);

    $this->actingAs($user)->post(route('vods.timestamps.store', $vod), [
        'label' => 'First dragon setup',
        'notes' => 'Check wave state before moving.',
        'time_seconds' => 245.25,
        'tags' => 'macro, objective',
    ])->assertRedirect();

    $timestamp = Timestamp::first();

    $this->actingAs($user)->post(route('vods.annotations.store', $vod), [
        'timestamp_id' => $timestamp->id,
        'frame_time_seconds' => 245.25,
        'payload' => [
            'color' => '#ef4444',
            'width' => 3,
            'strokes' => [[['x' => 0.1, 'y' => 0.2], ['x' => 0.5, 'y' => 0.6]]],
        ],
    ])->assertRedirect();

    expect($timestamp->fresh()->tags)->toBe(['macro', 'objective']);
    expect(Annotation::first()->payload['strokes'][0][0])->toBe(['x' => 0.1, 'y' => 0.2]);
});

test('users cannot access another owners vod', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $vod = Vod::create([
        'user_id' => $owner->id,
        'title' => 'Private review',
        'game' => 'league_of_legends',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'status' => Vod::STATUS_READY,
        'external_url' => 'https://youtu.be/abc123XYZ99',
        'external_id' => 'abc123XYZ99',
    ]);

    $this->actingAs($other)->get(route('vods.show', $vod))->assertForbidden();
});

test('a user can delete their vod and stored assets', function () {
    Storage::fake('local');
    $user = User::factory()->create();
    $vod = Vod::create([
        'user_id' => $user->id,
        'title' => 'Delete me',
        'game' => 'league_of_legends',
        'source_type' => Vod::SOURCE_LOCAL,
        'status' => Vod::STATUS_READY,
        'storage_path' => 'vods/'.$user->id.'/delete-me/source.mp4',
        'thumbnail_path' => 'vods/'.$user->id.'/delete-me/thumbnail.jpg',
    ]);
    VodAsset::create([
        'vod_id' => $vod->id,
        'kind' => 'source',
        'path' => 'vods/'.$user->id.'/delete-me/source.mp4',
    ]);
    $timestamp = Timestamp::create([
        'vod_id' => $vod->id,
        'user_id' => $user->id,
        'label' => 'Fight',
        'time_seconds' => 12,
    ]);
    Annotation::create([
        'vod_id' => $vod->id,
        'timestamp_id' => $timestamp->id,
        'user_id' => $user->id,
        'payload' => ['strokes' => []],
    ]);
    Storage::disk('local')->put($vod->storage_path, 'video');
    Storage::disk('local')->put($vod->thumbnail_path, 'thumb');

    $this->actingAs($user)
        ->delete(route('vods.destroy', $vod))
        ->assertRedirect(route('vods.index'));

    expect(Vod::count())->toBe(0)
        ->and(Timestamp::count())->toBe(0)
        ->and(Annotation::count())->toBe(0)
        ->and(VodAsset::count())->toBe(0);
    Storage::disk('local')->assertMissing('vods/'.$user->id.'/delete-me/source.mp4');
    Storage::disk('local')->assertMissing('vods/'.$user->id.'/delete-me/thumbnail.jpg');
});

test('users cannot delete another owners vod', function () {
    $owner = User::factory()->create();
    $other = User::factory()->create();
    $vod = Vod::create([
        'user_id' => $owner->id,
        'title' => 'Private review',
        'game' => 'league_of_legends',
        'source_type' => Vod::SOURCE_YOUTUBE_EMBED,
        'status' => Vod::STATUS_READY,
        'external_url' => 'https://youtu.be/abc123XYZ99',
        'external_id' => 'abc123XYZ99',
    ]);

    $this->actingAs($other)->delete(route('vods.destroy', $vod))->assertForbidden();

    expect($vod->fresh())->not->toBeNull();
});

test('download job marks vod failed when yt-dlp is unavailable', function () {
    Storage::fake('local');
    $user = User::factory()->create();
    $vod = Vod::create([
        'user_id' => $user->id,
        'title' => 'Download',
        'game' => 'league_of_legends',
        'source_type' => Vod::SOURCE_YOUTUBE_DOWNLOAD,
        'status' => Vod::STATUS_PROCESSING,
        'external_url' => 'https://youtu.be/abc123XYZ99',
        'external_id' => 'abc123XYZ99',
    ]);
    $previousPath = getenv('PATH');
    putenv('PATH=');

    try {
        (new DownloadYouTubeVod($vod->id))->handle(app(MediaMetadata::class));
    } finally {
        putenv('PATH='.$previousPath);
    }

    expect($vod->fresh()->status)->toBe(Vod::STATUS_FAILED);
});
