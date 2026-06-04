<?php

use App\Models\GameAsset;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('league asset sync caches data dragon records idempotently', function () {
    Storage::fake('local');
    Http::fake([
        'https://ddragon.leagueoflegends.com/api/versions.json' => Http::response(['16.9.1']),
        'https://ddragon.leagueoflegends.com/cdn/16.9.1/data/en_US/champion.json' => Http::response([
            'data' => [
                'Ahri' => [
                    'id' => 'Ahri',
                    'key' => '103',
                    'name' => 'Ahri',
                    'image' => ['full' => 'Ahri.png'],
                ],
            ],
        ]),
        'https://ddragon.leagueoflegends.com/cdn/16.9.1/data/en_US/champion/Ahri.json' => Http::response([
            'data' => [
                'Ahri' => [
                    'spells' => [
                        ['id' => 'AhriOrbofDeception', 'name' => 'Orb of Deception', 'image' => ['full' => 'AhriOrbofDeception.png']],
                    ],
                ],
            ],
        ]),
        'https://ddragon.leagueoflegends.com/cdn/16.9.1/data/en_US/summoner.json' => Http::response([
            'data' => [
                'SummonerFlash' => ['id' => 'SummonerFlash', 'key' => '4', 'name' => 'Flash', 'image' => ['full' => 'SummonerFlash.png']],
            ],
        ]),
        'https://ddragon.leagueoflegends.com/cdn/16.9.1/data/en_US/item.json' => Http::response([
            'data' => [
                '1001' => ['name' => 'Boots', 'image' => ['full' => '1001.png']],
            ],
        ]),
        'https://static.developer.riotgames.com/docs/lol/maps.json' => Http::response([
            ['mapId' => 11, 'mapName' => "Summoner's Rift"],
        ]),
        'https://ddragon.leagueoflegends.com/cdn/16.9.1/img/*' => Http::response('image-bytes'),
    ]);

    $this->artisan('league:sync-assets')->assertExitCode(0);
    $this->artisan('league:sync-assets')->assertExitCode(0);

    expect(GameAsset::count())->toBe(5)
        ->and(GameAsset::where('type', 'champion')->first()->name)->toBe('Ahri')
        ->and(GameAsset::where('type', 'ability')->first()->name)->toBe('Ahri - Orb of Deception')
        ->and(GameAsset::where('type', 'map')->first()->name)->toBe("Summoner's Rift");
});
