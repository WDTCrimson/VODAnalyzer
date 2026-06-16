<?php

use App\Models\Vod;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('App.Models.User.{id}', function ($user, $id) {
    return (int) $user->id === (int) $id;
});

// Presence channel for a live review on a specific VOD.
// Returns member info so all participants can see who's watching.
Broadcast::channel('review.{vodId}', function ($user, int $vodId) {
    $vod = Vod::find($vodId);

    if (! $vod) {
        return false;
    }

    $isOwner = $vod->user_id === $user->id;
    $isCoachOfOwner = $user->isCoach() && $vod->user?->coach_id === $user->id;
    $isStudentOfOwner = $user->isStudent() && $vod->user_id === $user->coach_id;
    $isMember = $vod->review_session_id
        ? $user->reviewSessionsAsMember()->whereKey($vod->review_session_id)->exists()
        : false;

    if (! ($isOwner || $isCoachOfOwner || $isStudentOfOwner || $isMember)) {
        return false;
    }

    return [
        'id' => $user->id,
        'name' => $user->name,
        'role' => $user->role,
    ];
});
