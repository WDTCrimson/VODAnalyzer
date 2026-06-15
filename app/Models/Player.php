<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable([
    'user_id',
    'name',
    'handle',
    'primary_game',
    'notes',
    'strengths',
    'weaknesses',
    'improvement_items',
    'champion_pool',
    'map_pool',
    'coach_notes',
])]
class Player extends Model
{
    protected function casts(): array
    {
        return [
            'improvement_items' => 'array',
            'champion_pool' => 'array',
            'map_pool' => 'array',
            'coach_notes' => 'array',
        ];
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function vods(): HasMany
    {
        return $this->hasMany(Vod::class);
    }

    public function reviewSessions(): HasMany
    {
        return $this->hasMany(ReviewSession::class);
    }
}
