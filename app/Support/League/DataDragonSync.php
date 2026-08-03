<?php

namespace App\Support\League;

use App\Models\GameAsset;
use Illuminate\Http\Client\Factory as HttpFactory;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class DataDragonSync
{
    public function __construct(private HttpFactory $http) {}

    public function sync(
        ?string $version = null,
        string $locale = 'en_US',
        ?callable $onProgress = null,
    ): array {
        $version ??= $this->latestVersion();
        $counts = [
            'champions' => 0,
            'abilities' => 0,
            'summoner_spells' => 0,
            'items' => 0,
            'maps' => 0,
        ];

        $champions = $this->json("https://ddragon.leagueoflegends.com/cdn/{$version}/data/{$locale}/champion.json")['data'] ?? [];
        $totalChampions = count($champions);
        $progress = 0;

        foreach ($champions as $champion) {
            $imagePath = $this->cacheImage(
                "https://ddragon.leagueoflegends.com/cdn/{$version}/img/champion/{$champion['image']['full']}",
                "game-assets/league_of_legends/{$version}/champions/{$champion['image']['full']}"
            );

            GameAsset::updateOrCreate(
                ['game' => 'league_of_legends', 'type' => 'champion', 'version' => $version, 'external_id' => (string) $champion['key']],
                [
                    'slug' => $champion['id'],
                    'name' => $champion['name'],
                    'image_path' => $imagePath,
                    'data' => $champion,
                ],
            );
            $counts['champions']++;
            $progress++;
            if ($onProgress !== null) {
                $onProgress('Syncing champions…', $progress, $totalChampions);
            }

            $detail = $this->json("https://ddragon.leagueoflegends.com/cdn/{$version}/data/{$locale}/champion/{$champion['id']}.json")['data'][$champion['id']] ?? null;
            $spells = $detail['spells'] ?? [];
            $spellProgress = 0;

            foreach ($spells as $spell) {
                $spellImagePath = $this->cacheImage(
                    "https://ddragon.leagueoflegends.com/cdn/{$version}/img/spell/{$spell['image']['full']}",
                    "game-assets/league_of_legends/{$version}/abilities/{$spell['image']['full']}"
                );

                GameAsset::updateOrCreate(
                    ['game' => 'league_of_legends', 'type' => 'ability', 'version' => $version, 'external_id' => $champion['id'].':'.$spell['id']],
                    [
                        'slug' => Str::slug($champion['id'].'-'.$spell['id']),
                        'name' => $champion['name'].' - '.$spell['name'],
                        'image_path' => $spellImagePath,
                        'data' => ['champion' => $champion['id'], 'spell' => $spell],
                    ],
                );
                $counts['abilities']++;
                $spellProgress++;
            }
        }

        if ($onProgress !== null) {
            $onProgress('Syncing champions…', $totalChampions, $totalChampions);
        }

        $summonerSpells = $this->json("https://ddragon.leagueoflegends.com/cdn/{$version}/data/{$locale}/summoner.json")['data'] ?? [];
        $totalSummonerSpells = count($summonerSpells);
        $progress = 0;

        foreach ($summonerSpells as $spell) {
            $imagePath = $this->cacheImage(
                "https://ddragon.leagueoflegends.com/cdn/{$version}/img/spell/{$spell['image']['full']}",
                "game-assets/league_of_legends/{$version}/summoner-spells/{$spell['image']['full']}"
            );

            GameAsset::updateOrCreate(
                ['game' => 'league_of_legends', 'type' => 'summoner_spell', 'version' => $version, 'external_id' => (string) $spell['key']],
                [
                    'slug' => $spell['id'],
                    'name' => $spell['name'],
                    'image_path' => $imagePath,
                    'data' => $spell,
                ],
            );
            $counts['summoner_spells']++;
            $progress++;
            if ($onProgress !== null) {
                $onProgress('Syncing summoner spells…', $progress, $totalSummonerSpells);
            }
        }

        $items = $this->json("https://ddragon.leagueoflegends.com/cdn/{$version}/data/{$locale}/item.json")['data'] ?? [];
        $totalItems = count($items);
        $progress = 0;

        foreach ($items as $id => $item) {
            $image = $item['image']['full'] ?? null;
            $imagePath = $image ? $this->cacheImage(
                "https://ddragon.leagueoflegends.com/cdn/{$version}/img/item/{$image}",
                "game-assets/league_of_legends/{$version}/items/{$image}"
            ) : null;

            GameAsset::updateOrCreate(
                ['game' => 'league_of_legends', 'type' => 'item', 'version' => $version, 'external_id' => (string) $id],
                [
                    'slug' => Str::slug($item['name'] ?? $id),
                    'name' => $item['name'] ?? $id,
                    'image_path' => $imagePath,
                    'data' => $item,
                ],
            );
            $counts['items']++;
            $progress++;
            if ($onProgress !== null) {
                $onProgress('Syncing items…', $progress, $totalItems);
            }
        }

        $maps = $this->json('https://static.developer.riotgames.com/docs/lol/maps.json');
        $totalMaps = count($maps);
        $progress = 0;

        foreach ($maps as $map) {
            $mapId = (string) $map['mapId'];
            $imageName = "map{$mapId}.png";
            $imagePath = $this->cacheImage(
                "https://ddragon.leagueoflegends.com/cdn/{$version}/img/map/{$imageName}",
                "game-assets/league_of_legends/{$version}/maps/{$imageName}"
            );

            GameAsset::updateOrCreate(
                ['game' => 'league_of_legends', 'type' => 'map', 'version' => $version, 'external_id' => $mapId],
                [
                    'slug' => Str::slug($map['mapName']),
                    'name' => $map['mapName'],
                    'image_path' => $imagePath,
                    'data' => $map,
                ],
            );
            $counts['maps']++;
            $progress++;
            if ($onProgress !== null) {
                $onProgress('Syncing maps…', $progress, $totalMaps);
            }
        }

        return ['version' => $version, ...$counts];
    }

    private function latestVersion(): string
    {
        $versions = $this->json('https://ddragon.leagueoflegends.com/api/versions.json');

        return $versions[0] ?? throw new \RuntimeException('Data Dragon did not return a latest version.');
    }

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
}
