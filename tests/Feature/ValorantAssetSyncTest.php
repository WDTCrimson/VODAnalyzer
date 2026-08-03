<?php

use App\Models\GameAsset;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;

uses(RefreshDatabase::class);

test('valorant asset sync stores agents abilities and tactical maps only', function () {
    Storage::fake('public');
    Http::fake([
        'https://valorant-api.com/v1/agents*' => Http::response([
            'data' => [[
                'uuid' => 'breach-id',
                'displayName' => 'Breach',
                'displayIconSmall' => 'https://assets.test/breach.png',
                'description' => 'Initiator',
                'role' => ['displayName' => 'Initiator'],
                'abilities' => [[
                    'slot' => 'Ultimate',
                    'displayName' => 'Rolling Thunder',
                    'displayIcon' => 'https://assets.test/rolling-thunder.png',
                    'description' => 'Send a cascading quake.',
                ]],
            ], [
                'uuid' => 'kayo-id',
                'displayName' => 'KAY/O',
                'displayIconSmall' => 'https://assets.test/kayo.png',
                'description' => 'Initiator',
                'role' => ['displayName' => 'Initiator'],
                'abilities' => [[
                    'slot' => 'Grenade',
                    'displayName' => 'ZERO/point',
                    'displayIcon' => 'https://assets.test/zero-point.png',
                    'description' => 'Throw a suppression blade.',
                ]],
            ]],
        ]),
        'https://valorant-api.com/v1/maps*' => Http::response([
            'data' => [
                [
                    'uuid' => 'ascent-id',
                    'displayName' => 'Ascent',
                    'displayIcon' => 'https://assets.test/ascent.png',
                    'tacticalDescription' => 'A/B Sites',
                    'mapUrl' => '/Game/Maps/Ascent/Ascent',
                    'xMultiplier' => 0.00007,
                    'yMultiplier' => -0.00007,
                    'xScalarToAdd' => 0.813895,
                    'yScalarToAdd' => 0.573242,
                    'callouts' => [[
                        'regionName' => 'Tree',
                        'superRegionName' => 'A',
                        'location' => ['x' => 3980.9062, 'y' => -5938.758],
                    ], [
                        'regionName' => 'Spawn',
                        'superRegionName' => 'Attacker Side',
                        'location' => ['x' => 60.0, 'y' => 60.0],
                    ]],
                ],
                [
                    'uuid' => 'range-id',
                    'displayName' => 'The Range',
                    'displayIcon' => 'https://assets.test/range.png',
                    'tacticalDescription' => null,
                    'mapUrl' => '/Game/Maps/Poveglia/Range',
                ],
            ],
        ]),
        'https://assets.test/*' => Http::response('image-bytes'),
    ]);

    $this->artisan('valorant:sync-assets')->assertExitCode(0);
    $this->artisan('valorant:sync-assets')->assertExitCode(0);

    expect(GameAsset::count())->toBe(5)
        ->and(GameAsset::where('type', 'agent')->first()->name)->toBe('Breach')
        ->and(GameAsset::where('type', 'ability')->first()->name)->toBe('Breach — Rolling Thunder')
        ->and(GameAsset::where('type', 'ability')->first()->data['overlay'])->toBe([
            'type' => 'directional-rectangle',
            'width_meters' => 18,
            'length_meters' => 38,
            'pivot' => 'start',
        ])
        ->and(GameAsset::where('name', 'KAY/O — ZERO/point')->first()->data['overlay'])->toBe([
            'type' => 'range-circle',
            'diameter_normalized' => 0.187,
        ])
        ->and(GameAsset::where('type', 'map')->first()->name)->toBe('Ascent')
        ->and(GameAsset::where('type', 'map')->first()->data['callouts'][0]['name'])->toBe('A Tree')
        ->and(GameAsset::where('type', 'map')->first()->data['default_rotation'])->toBe(90)
        ->and(GameAsset::where('type', 'map')->first()->data['meters_to_normalized'])->toBe([
            'x' => 0.007,
            'y' => 0.007,
        ])
        ->and(GameAsset::where('name', 'The Range')->exists())->toBeFalse();
});
