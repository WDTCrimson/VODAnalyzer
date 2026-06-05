<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class VodShare extends Model
{
    protected $fillable = ['vod_id', 'student_id'];

    public function vod(): BelongsTo
    {
        return $this->belongsTo(Vod::class);
    }

    public function student(): BelongsTo
    {
        return $this->belongsTo(User::class, 'student_id');
    }
}
