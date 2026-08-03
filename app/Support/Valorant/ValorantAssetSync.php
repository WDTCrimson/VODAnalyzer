<?php

namespace App\Support\Valorant;

use App\Models\GameAsset;
use App\Models\Vod;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class ValorantAssetSync
{
    private const API_ROOT = 'https://valorant-api.com/v1';

    public function __construct(private HttpFactory $http) {}

    /** @return array{version: string, agents: int, abilities: int, maps: int} */
    public function sync(string $locale = 'en-US'): array
    {
        $version = now()->format('Y.m.d');
        $agents = $this->json(self::API_ROOT.'/agents?isPlayableCharacter=true&language='.$locale)['data'] ?? [];
        $maps = array_values(array_filter(
            $this->json(self::API_ROOT.'/maps?language='.$locale)['data'] ?? [],
            fn (array $map) => filled($map['tacticalDescription'] ?? null),
        ));
        $abilityCount = 0;

        foreach ($agents as $agent) {
            $portraitUrl = $agent['displayIconSmall'] ?? $agent['displayIcon'] ?? null;
            $imagePath = $portraitUrl ? $this->cacheImage(
                $portraitUrl,
                'game-assets/valorant/'.$version.'/agents/'.$agent['uuid'].'.png',
            ) : null;

            GameAsset::updateOrCreate(
                [
                    'game' => Vod::GAME_VALORANT,
                    'type' => 'agent',
                    'version' => $version,
                    'external_id' => $agent['uuid'],
                ],
                [
                    'slug' => Str::slug($agent['displayName']),
                    'name' => $agent['displayName'],
                    'image_path' => $imagePath,
                    'data' => [
                        'description' => $agent['description'] ?? null,
                        'role' => $agent['role']['displayName'] ?? null,
                    ],
                ],
            );

            foreach ($agent['abilities'] ?? [] as $index => $ability) {
                $abilityName = $ability['displayName'] ?? null;

                if (! $abilityName) {
                    continue;
                }

                $slot = $ability['slot'] ?? 'ability-'.$index;
                $abilityImageUrl = $ability['displayIcon'] ?? null;
                $abilityImagePath = $abilityImageUrl ? $this->cacheImage(
                    $abilityImageUrl,
                    'game-assets/valorant/'.$version.'/abilities/'.$agent['uuid'].'-'.$slot.'.png',
                ) : null;

                GameAsset::updateOrCreate(
                    [
                        'game' => Vod::GAME_VALORANT,
                        'type' => 'ability',
                        'version' => $version,
                        'external_id' => $agent['uuid'].':'.$slot,
                    ],
                    [
                        'slug' => Str::slug($agent['displayName'].'-'.$abilityName),
                        'name' => $agent['displayName'].' — '.$abilityName,
                        'image_path' => $abilityImagePath,
                        'data' => [
                            'agent_id' => $agent['uuid'],
                            'agent_name' => $agent['displayName'],
                            'slot' => $slot,
                            'description' => $ability['description'] ?? null,
                            'overlay' => $this->abilityOverlay(
                                $agent['displayName'],
                                $abilityName,
                            ),
                        ],
                    ],
                );
                $abilityCount++;
            }
        }

        foreach ($maps as $map) {
            $callouts = $this->mapCallouts($map);
            $imageUrl = $map['displayIcon'] ?? $map['listViewIcon'] ?? null;
            $imagePath = $imageUrl ? $this->cacheImage(
                $imageUrl,
                'game-assets/valorant/'.$version.'/maps/'.$map['uuid'].'.png',
            ) : null;

            GameAsset::updateOrCreate(
                [
                    'game' => Vod::GAME_VALORANT,
                    'type' => 'map',
                    'version' => $version,
                    'external_id' => $map['uuid'],
                ],
                [
                    'slug' => Str::slug($map['displayName']),
                    'name' => $map['displayName'],
                    'image_path' => $imagePath,
                    'data' => [
                        'source_url' => $map['mapUrl'] ?? null,
                        'callouts' => $callouts,
                        'default_rotation' => $this->defaultRotation($callouts),
                        'meters_to_normalized' => [
                            'x' => round(abs((float) ($map['xMultiplier'] ?? 0)) * 100, 6) ?: 0.007,
                            'y' => round(abs((float) ($map['yMultiplier'] ?? 0)) * 100, 6) ?: 0.007,
                        ],
                    ],
                ],
            );
        }

        GameAsset::where('game', Vod::GAME_VALORANT)
            ->where('type', 'map')
            ->where('version', $version)
            ->whereNotIn('external_id', array_column($maps, 'uuid'))
            ->delete();

        return [
            'version' => $version,
            'agents' => count($agents),
            'abilities' => $abilityCount,
            'maps' => count($maps),
        ];
    }

    /** @return array<string, mixed> */
    private function json(string $url): array
    {
        return $this->http->timeout(30)->retry(2, 300)->get($url)->throw()->json();
    }

    private function cacheImage(string $url, string $path): ?string
    {
        if (Storage::disk('public')->exists($path)) {
            return $path;
        }

        try {
            $response = $this->http->timeout(30)->retry(2, 300)->get($url);

            if ($response->failed()) {
                return null;
            }

            Storage::disk('public')->put($path, $response->body());

            return $path;
        } catch (\Exception) {
            return null;
        }
    }

    /** @param array<string, mixed> $map */
    private function mapCallouts(array $map): array
    {
        $xMultiplier = (float) ($map['xMultiplier'] ?? 0);
        $yMultiplier = (float) ($map['yMultiplier'] ?? 0);
        $xScalar = (float) ($map['xScalarToAdd'] ?? 0);
        $yScalar = (float) ($map['yScalarToAdd'] ?? 0);

        return collect($map['callouts'] ?? [])
            ->map(function (array $callout) use ($xMultiplier, $yMultiplier, $xScalar, $yScalar) {
                $region = trim((string) ($callout['regionName'] ?? ''));
                $superRegion = trim((string) ($callout['superRegionName'] ?? ''));
                $worldX = (float) ($callout['location']['x'] ?? 0);
                $worldY = (float) ($callout['location']['y'] ?? 0);
                $name = $superRegion && ! str_starts_with($region, $superRegion.' ')
                    ? trim($superRegion.' '.$region)
                    : $region;

                return [
                    'name' => $name,
                    'x' => round($worldY * $xMultiplier + $xScalar, 6),
                    'y' => round($worldX * $yMultiplier + $yScalar, 6),
                ];
            })
            ->filter(fn (array $callout) => $callout['name'] !== ''
                && $callout['x'] >= 0 && $callout['x'] <= 1
                && $callout['y'] >= 0 && $callout['y'] <= 1)
            ->unique(fn (array $callout) => $callout['name'].':'.$callout['x'].':'.$callout['y'])
            ->values()
            ->all();
    }

    /** @param array<int, array{name: string, x: float, y: float}> $callouts */
    private function defaultRotation(array $callouts): int
    {
        $attackerSpawn = collect($callouts)->first(function (array $callout) {
            $name = strtolower($callout['name']);

            return str_contains($name, 'attacker') && str_contains($name, 'spawn');
        });

        if (! $attackerSpawn || $attackerSpawn['y'] >= 0.7) {
            return 0;
        }

        if ($attackerSpawn['x'] >= 0.7) {
            return 90;
        }

        if ($attackerSpawn['x'] <= 0.3) {
            return 270;
        }

        return $attackerSpawn['y'] <= 0.3 ? 180 : 0;
    }

    /** @return array<string, int|float|string>|null */
    private function abilityOverlay(string $agentName, string $abilityName): ?array
    {
        if ($agentName === 'Breach' && $abilityName === 'Rolling Thunder') {
            return [
                'type' => 'directional-rectangle',
                'width_meters' => 18,
                'length_meters' => 38,
                'pivot' => 'start',
            ];
        }

        $rangeCircles = [
            'Brimstone' => [
                'Stim Beacon' => 0.075,
                'Orbital Strike' => 0.1,
            ],
            'Chamber' => [
                'Trademark' => 0.595,
                'Rendezvous' => 0.216,
            ],
            'Cypher' => [
                'Cyber Cage' => 0.042,
            ],
            'Deadlock' => [
                'Sonic Sensor' => 0.097,
            ],
            'Fade' => [
                'Seize' => 0.078,
            ],
            'KAY/O' => [
                'ZERO/point' => 0.187,
                'NULL/cmd' => 0.5,
            ],
            'Killjoy' => [
                'Lockdown' => 0.375,
            ],
            'Neon' => [
                'Relay Bolt' => 0.062,
            ],
            'Skye' => [
                'Regrowth' => 0.21,
            ],
            'Sova' => [
                'Recon Bolt' => 0.336,
            ],
            'Tejo' => [
                'Stealth Drone' => 0.187,
            ],
            'Vyse' => [
                'Steel Garden' => 0.323,
            ],
        ];

        $diameter = $rangeCircles[$agentName][$abilityName] ?? null;

        if ($diameter !== null) {
            return [
                'type' => 'range-circle',
                'diameter_normalized' => $diameter,
            ];
        }

        return null;
    }
}
