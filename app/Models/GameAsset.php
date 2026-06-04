<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\Storage;

#[Fillable(['game', 'type', 'version', 'external_id', 'slug', 'name', 'image_path', 'data'])]
class GameAsset extends Model
{
    protected function casts(): array
    {
        return [
            'data' => 'array',
        ];
    }

    public function getImageUrlAttribute(): ?string
    {
        if (! $this->image_path) {
            return null;
        }

        // Return a relative URL so images work regardless of which port
        // the development server is running on.
        return parse_url(Storage::disk('public')->url($this->image_path), PHP_URL_PATH);
    }
}
