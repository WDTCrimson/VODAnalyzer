<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['vod_id', 'kind', 'disk', 'path', 'mime_type', 'size_bytes', 'metadata'])]
class VodAsset extends Model
{
    protected function casts(): array
    {
        return [
            'metadata' => 'array',
        ];
    }

    public function vod(): BelongsTo
    {
        return $this->belongsTo(Vod::class);
    }
}
