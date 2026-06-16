<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class PlaybackSync implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly int $vodId,
        public readonly float $currentTime,
        public readonly bool $isPlaying,
    ) {}

    public function broadcastOn(): array
    {
        return [new PresenceChannel("review.{$this->vodId}")];
    }

    public function broadcastAs(): string
    {
        return 'playback.sync';
    }
}
