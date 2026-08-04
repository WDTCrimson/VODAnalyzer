<?php

use App\Models\GameAsset;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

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
                ], [
                    'slot' => 'Signature',
                    'displayName' => 'Fault Line',
                    'displayIcon' => 'https://assets.test/fault-line.png',
                    'description' => 'Charge a seismic blast.',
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
            ], [
                'uuid' => 'fade-id',
                'displayName' => 'Fade',
                'displayIconSmall' => 'https://assets.test/fade.png',
                'description' => 'Initiator',
                'role' => ['displayName' => 'Initiator'],
                'abilities' => [[
                    'slot' => 'Ultimate',
                    'displayName' => 'Nightfall',
                    'displayIcon' => 'https://assets.test/nightfall.png',
                    'description' => 'Send out a wave of nightmare energy.',
                ]],
            ], [
                'uuid' => 'phoenix-id',
                'displayName' => 'Phoenix',
                'displayIconSmall' => 'https://assets.test/phoenix.png',
                'description' => 'Duelist',
                'role' => ['displayName' => 'Duelist'],
                'abilities' => [[
                    'slot' => 'Signature',
                    'displayName' => 'Blaze',
                    'displayIcon' => 'https://assets.test/blaze.png',
                    'description' => 'Cast a curving wall of flame.',
                ]],
            ], [
                'uuid' => 'astra-id',
                'displayName' => 'Astra',
                'displayIconSmall' => 'https://assets.test/astra.png',
                'description' => 'Controller',
                'role' => ['displayName' => 'Controller'],
                'abilities' => [[
                    'slot' => 'Ultimate',
                    'displayName' => 'Astral Form / Cosmic Divide',
                    'displayIcon' => 'https://assets.test/cosmic-divide.png',
                    'description' => 'Create an infinite wall.',
                ]],
            ],
            ]]),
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

    expect(GameAsset::count())->toBe(12)
        ->and(GameAsset::where('type', 'agent')->first()->name)->toBe('Breach')
        ->and(GameAsset::where('type', 'ability')->first()->name)->toBe('Breach — Rolling Thunder')
        ->and(GameAsset::where('type', 'ability')->first()->data['overlay'])->toBe([
            'type' => 'directional-rectangle',
            'width_meters' => 18,
            'length_meters' => 32,
            'pivot' => 'start',
        ])
        ->and(GameAsset::where('name', 'Fade — Nightfall')->first()->data['overlay'])->toBe([
            'type' => 'directional-rectangle',
            'width_meters' => 20,
            'length_meters' => 40,
            'pivot' => 'start',
        ])
        ->and(GameAsset::where('name', 'KAY/O — ZERO/point')->first()->data['overlay'])->toBe([
            'type' => 'range-circle',
            'diameter_normalized' => 0.187,
        ])
        ->and(GameAsset::where('name', 'Breach — Fault Line')->first()->data['overlay'])->toBe([
            'type' => 'directional-rectangle',
            'width_meters' => 8,
            'length_meters' => 56,
            'min_length_meters' => 8,
            'max_length_meters' => 56,
            'start_offset_meters' => 8,
            'adjustable_length' => true,
            'pivot' => 'start',
        ])
        ->and(GameAsset::where('name', 'Phoenix — Blaze')->first()->data['overlay'])->toBe([
            'type' => 'path-wall',
            'width_meters' => 1,
            'min_length_meters' => 1,
            'max_length_meters' => 21,
        ])
        ->and(GameAsset::where('name', 'Astra — Astral Form / Cosmic Divide')->first()->data['overlay'])->toBe([
            'type' => 'path-wall',
            'width_meters' => 1,
            'infinite_line' => true,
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

test('valorant asset sync stores meter-based smoke footprints', function (
    string $agent,
    string $ability,
    float|int $radius,
    string $color,
    string $source,
) {
    Storage::fake('public');
    Http::fake([
        'https://valorant-api.com/v1/agents*' => Http::response([
            'data' => [[
                'uuid' => Str::slug($agent).'-id',
                'displayName' => $agent,
                'displayIconSmall' => 'https://assets.test/agent.png',
                'description' => 'Controller',
                'role' => ['displayName' => 'Controller'],
                'abilities' => [[
                    'slot' => 'Signature',
                    'displayName' => $ability,
                    'displayIcon' => 'https://assets.test/ability.png',
                    'description' => 'Block vision with smoke.',
                ]],
            ]],
        ]),
        'https://valorant-api.com/v1/maps*' => Http::response(['data' => []]),
        'https://assets.test/*' => Http::response('image-bytes'),
    ]);

    $this->artisan('valorant:sync-assets')->assertExitCode(0);

    expect(GameAsset::where('type', 'ability')->sole()->data['overlay'])->toBe([
        'type' => 'area-circle',
        'radius_meters' => $radius,
        'color' => $color,
        'measurement_source' => $source,
        'visual_variant' => 'smoke',
    ]);
})->with([
    'Astra Nebula' => ['Astra', 'Nebula  / Dissipate', 4.75, '#7657d6', 'riot-patch'],
    'Brimstone Sky Smoke' => ['Brimstone', 'Sky Smoke', 4.15, '#6d7580', 'riot-patch'],
    'Clove Ruse' => ['Clove', 'Ruse', 4, '#d56ba8', 'game-files'],
    'Harbor Cove' => ['Harbor', 'Cove', 4.75, '#3d9fc4', 'valoplant'],
    'Jett Cloudburst' => ['Jett', 'Cloudburst', 3.35, '#a7d8e8', 'game-files'],
    'Omen Dark Cover' => ['Omen', 'Dark Cover', 4, '#55438f', 'measured'],
    'Viper Poison Cloud' => ['Viper', 'Poison Cloud', 4.5, '#4f9f60', 'game-files'],
]);

test('valorant asset sync stores meter-based ground effect footprints', function (
    string $agent,
    string $ability,
    array $overlay,
) {
    Storage::fake('public');
    Http::fake([
        'https://valorant-api.com/v1/agents*' => Http::response([
            'data' => [[
                'uuid' => Str::slug($agent).'-id',
                'displayName' => $agent,
                'displayIconSmall' => 'https://assets.test/agent.png',
                'description' => 'Agent',
                'role' => ['displayName' => 'Agent'],
                'abilities' => [[
                    'slot' => 'Basic',
                    'displayName' => $ability,
                    'displayIcon' => 'https://assets.test/ability.png',
                    'description' => 'Create a ground effect.',
                ]],
            ]],
        ]),
        'https://valorant-api.com/v1/maps*' => Http::response(['data' => []]),
        'https://assets.test/*' => Http::response('image-bytes'),
    ]);

    $this->artisan('valorant:sync-assets')->assertExitCode(0);

    expect(GameAsset::where('type', 'ability')->sole()->data['overlay'])->toBe([
        'type' => 'area-circle',
        ...$overlay,
    ]);
})->with([
    'Astra Gravity Well' => ['Astra', 'Gravity Well', ['radius_meters' => 4.75, 'color' => '#6748b5', 'visual_variant' => 'control', 'measurement_source' => 'riot-patch']],
    'Astra Nova Pulse' => ['Astra', 'Nova Pulse', ['radius_meters' => 4.75, 'color' => '#9272e8', 'visual_variant' => 'control', 'measurement_source' => 'riot-patch']],
    'Brimstone Incendiary' => ['Brimstone', 'Incendiary', ['radius_meters' => 4.5, 'color' => '#ef5c2f', 'visual_variant' => 'hazard', 'measurement_source' => 'game-files']],
    'KAY/O FRAG/ment' => ['KAY/O', 'FRAG/ment', ['radius_meters' => 4, 'inner_radius_meters' => 1, 'color' => '#e6533f', 'visual_variant' => 'hazard', 'measurement_source' => 'game-files']],
    'Killjoy Nanoswarm' => ['Killjoy', 'Nanoswarm', ['radius_meters' => 4.5, 'color' => '#e2b52f', 'visual_variant' => 'hazard', 'measurement_source' => 'game-files']],
    'Phoenix Hot Hands' => ['Phoenix', 'Hot Hands', ['radius_meters' => 4.5, 'color' => '#ff7a2f', 'visual_variant' => 'hazard', 'measurement_source' => 'measured']],
    'Sage Slow Orb' => ['Sage', 'Slow Orb', ['radius_meters' => 6, 'color' => '#61c8d6', 'visual_variant' => 'control', 'measurement_source' => 'valoplant']],
    'Viper Snake Bite' => ['Viper', 'Snake Bite', ['radius_meters' => 4.5, 'color' => '#82b83f', 'visual_variant' => 'hazard', 'measurement_source' => 'riot-patch']],
]);
