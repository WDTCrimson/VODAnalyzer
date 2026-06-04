<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

#[Fillable(['vod_id', 'user_id', 'label', 'notes', 'time_seconds', 'tags', 'color'])]
class Timestamp extends Model
{
    protected function casts(): array
    {
        return [
            'time_seconds' => 'decimal:3',
            'tags' => 'array',
        ];
    }

    public function vod(): BelongsTo
    {
        return $this->belongsTo(Vod::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function annotations(): HasMany
    {
        return $this->hasMany(Annotation::class);
    }
}
