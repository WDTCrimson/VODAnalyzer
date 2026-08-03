<?php

namespace App\Support\Strategy;

use App\Models\GameAsset;
use App\Models\Vod;
use Illuminate\Validation\ValidationException;

class StrategyPayloadValidator
{
    /** @param array<string, mixed> $payload */
    public function validate(Vod $vod, array $payload): void
    {
        $renderer = $payload['renderer'] ?? null;

        if ($renderer !== null && ! in_array($renderer, ['league-2d', 'valorant-2d'], true)) {
            $this->fail('The selected strategy renderer is not supported.');
        }

        if (isset($payload['schemaVersion']) && ! is_numeric($payload['schemaVersion'])) {
            $this->fail('The strategy schema version must be numeric.');
        }

        $isValorant = $renderer === 'valorant-2d';

        if ($isValorant && $vod->game !== Vod::GAME_VALORANT) {
            $this->fail('Valorant strategies can only be saved on Valorant VODs.');
        }

        if (! $isValorant && $vod->game !== Vod::GAME_LEAGUE_OF_LEGENDS) {
            $this->fail('League strategies can only be saved on League of Legends VODs.');
        }

        if (! $isValorant) {
            return;
        }

        if (($payload['game'] ?? null) !== Vod::GAME_VALORANT) {
            $this->fail('The strategy game must match the VOD game.');
        }

        if (isset($payload['mapRotation'])
            && (! is_numeric($payload['mapRotation'])
                || ! in_array((int) $payload['mapRotation'], [0, 90, 180, 270], true))) {
            $this->fail('The map rotation must use a 90-degree increment.');
        }

        $mapAssetId = $payload['mapAssetId'] ?? null;
        if (! is_numeric($mapAssetId) || ! $this->assetExists((int) $mapAssetId, 'map')) {
            $this->fail('The selected map is not a valid Valorant map asset.');
        }

        $elements = $payload['elements'] ?? null;
        if (! is_array($elements)) {
            $this->fail('The strategy elements must be an array.');
        }

        $agentIds = collect($elements)
            ->filter(fn ($element) => is_array($element) && ($element['type'] ?? null) === 'icon')
            ->pluck('assetId')
            ->filter(fn ($id) => is_numeric($id))
            ->map(fn ($id) => (int) $id)
            ->unique();

        if ($agentIds->isNotEmpty()) {
            $validCount = GameAsset::where('game', Vod::GAME_VALORANT)
                ->where('type', 'agent')
                ->whereIn('id', $agentIds)
                ->count();

            if ($validCount !== $agentIds->count()) {
                $this->fail('One or more agent tokens reference invalid Valorant assets.');
            }
        }

        $abilityIds = collect($elements)
            ->filter(fn ($element) => is_array($element) && ($element['type'] ?? null) === 'ability')
            ->pluck('assetId')
            ->filter(fn ($id) => is_numeric($id))
            ->map(fn ($id) => (int) $id)
            ->unique();

        if ($abilityIds->isNotEmpty()) {
            $validCount = GameAsset::where('game', Vod::GAME_VALORANT)
                ->where('type', 'ability')
                ->whereIn('id', $abilityIds)
                ->count();

            if ($validCount !== $abilityIds->count()) {
                $this->fail('One or more ability markers reference invalid Valorant assets.');
            }
        }
    }

    private function assetExists(int $id, string $type): bool
    {
        return GameAsset::whereKey($id)
            ->where('game', Vod::GAME_VALORANT)
            ->where('type', $type)
            ->exists();
    }

    private function fail(string $message): never
    {
        throw ValidationException::withMessages(['payload' => $message]);
    }
}
