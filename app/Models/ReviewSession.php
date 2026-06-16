<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

#[Fillable(['user_id', 'player_id', 'title', 'game', 'share_token', 'invited_emails', 'last_reviewed_at', 'is_live', 'live_started_at', 'live_vod_id'])]
class ReviewSession extends Model
{
    protected static function booted(): void
    {
        static::creating(function (ReviewSession $session) {
            $session->share_token ??= Str::random(40);
        });
    }

    protected function casts(): array
    {
        return [
            'invited_emails' => 'array',
            'last_reviewed_at' => 'datetime',
            'live_started_at' => 'datetime',
            'is_live' => 'boolean',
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

    public function vods(): HasMany
    {
        return $this->hasMany(Vod::class);
    }

    public function members(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withPivot('role')->withTimestamps();
    }
}
