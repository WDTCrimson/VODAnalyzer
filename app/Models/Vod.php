<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

#[Fillable([
    'user_id',
    'player_id',
    'review_session_id',
    'game',
    'title',
    'source_type',
    'status',
    'external_url',
    'external_id',
    'storage_path',
    'thumbnail_path',
    'mime_type',
    'duration_seconds',
    'metadata',
    'imported_at',
    'last_reviewed_at',
    'visible_to_students',
])]
class Vod extends Model
{
    public const GAME_LEAGUE_OF_LEGENDS = 'league_of_legends';

    public const GAME_VALORANT = 'valorant';

    public const SUPPORTED_GAMES = [
        self::GAME_LEAGUE_OF_LEGENDS,
        self::GAME_VALORANT,
    ];

    public const SOURCE_LOCAL = 'local';

    public const SOURCE_YOUTUBE_EMBED = 'youtube_embed';

    public const SOURCE_YOUTUBE_DOWNLOAD = 'youtube_download';

    public const STATUS_PENDING = 'pending';

    public const STATUS_PROCESSING = 'processing';

    public const STATUS_READY = 'ready';

    public const STATUS_FAILED = 'failed';

    protected function casts(): array
    {
        return [
            'duration_seconds' => 'decimal:3',
            'metadata' => 'array',
            'imported_at' => 'datetime',
            'last_reviewed_at' => 'datetime',
            'visible_to_students' => 'boolean',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function player(): BelongsTo
    {
        return $this->belongsTo(Player::class);
    }

    public function reviewSession(): BelongsTo
    {
        return $this->belongsTo(ReviewSession::class);
    }

    public function assets(): HasMany
    {
        return $this->hasMany(VodAsset::class);
    }

    public function timestamps(): HasMany
    {
        return $this->hasMany(Timestamp::class)->orderBy('time_seconds');
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class);
    }

    public function sharedWithStudents(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'vod_shares', 'vod_id', 'student_id')
            ->withTimestamps();
    }

    public function getMediaUrlAttribute(): ?string
    {
        return $this->storage_path ? Storage::disk('local')->url($this->storage_path) : null;
    }

    public function getThumbnailUrlAttribute(): ?string
    {
        if ($this->thumbnail_path) {
            return Storage::disk('local')->url($this->thumbnail_path);
        }

        if ($this->external_id) {
            return "https://img.youtube.com/vi/{$this->external_id}/hqdefault.jpg";
        }

        return null;
    }
}
