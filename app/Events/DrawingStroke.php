<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class DrawingStroke implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly int $vodId,
        public readonly string $tool,
        public readonly array $points,
        public readonly string $color,
        public readonly int $width,
        public readonly bool $isFinal,
        public readonly int $strokeId,
    ) {}

    public function broadcastOn(): array
    {
        return [new PresenceChannel("review.{$this->vodId}")];
    }

    public function broadcastAs(): string
    {
        return 'drawing.stroke';
    }
}
