<?php

namespace App\Events;

use Illuminate\Broadcasting\InteractsWithSockets;
use Illuminate\Broadcasting\PresenceChannel;
use Illuminate\Contracts\Broadcasting\ShouldBroadcast;
use Illuminate\Foundation\Events\Dispatchable;
use Illuminate\Queue\SerializesModels;

class ChatMessageSent implements ShouldBroadcast
{
    use Dispatchable, InteractsWithSockets, SerializesModels;

    public function __construct(
        public readonly int $vodId,
        public readonly int $userId,
        public readonly string $userName,
        public readonly string $message,
        public readonly string $sentAt,
    ) {}

    public function broadcastOn(): array
    {
        return [new PresenceChannel("review.{$this->vodId}")];
    }

    public function broadcastAs(): string
    {
        return 'chat.message';
    }
}
