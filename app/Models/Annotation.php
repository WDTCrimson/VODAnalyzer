<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['vod_id', 'timestamp_id', 'user_id', 'type', 'frame_time_seconds', 'payload'])]
class Annotation extends Model
{
    protected function casts(): array
    {
        return [
            'frame_time_seconds' => 'decimal:3',
            'payload' => 'array',
        ];
    }

    public function vod(): BelongsTo
    {
        return $this->belongsTo(Vod::class);
    }

    public function timestamp(): BelongsTo
    {
        return $this->belongsTo(Timestamp::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }
}
