import { router } from '@inertiajs/react';
import { MapPin, RotateCcw, RotateCw, X } from 'lucide-react';
import { useState } from 'react';
import { getGameLabel } from '@/lib/games';
import type { GameAssets, SupportedGame } from '@/types';
import StrategyCanvas from './strategy-canvas';
import type {
    MapRotation,
    StrategyElement,
    StrategyMapCallout,
} from './strategy-canvas';

export type LeagueStrategyPayload = {
    renderer?: 'league-2d';
    schemaVersion?: number;
    game?: 'league_of_legends';
    elements?: StrategyElement[];
};

export type ValorantStrategyPayload = {
    renderer: 'valorant-2d';
    schemaVersion: 1;
    game: 'valorant';
    mapAssetId: number;
    mapRotation?: MapRotation;
    elements: StrategyElement[];
};

export type StrategyModalPayload =
    | LeagueStrategyPayload
    | ValorantStrategyPayload
    | { renderer: 'valorant-3d' };

type Props = {
    open: boolean;
    onClose: () => void;
    vodId: number;
    game: SupportedGame;
    gameAssets: GameAssets;
    timestampId: number | null;
    currentTime?: number;
    existingAnnotationId?: number | null;
    leagueMapImageUrl: string;
    initialPayload?: StrategyModalPayload | null;
    readOnly?: boolean;
};

function payloadElements(payload?: StrategyModalPayload | null) {
    return 'elements' in (payload ?? {})
        ? ((payload as LeagueStrategyPayload | ValorantStrategyPayload)
              .elements ?? [])
        : [];
}

function rotateElements(
    elements: StrategyElement[],
    direction: 'clockwise' | 'counterclockwise',
) {
    const rotatePoint = (point: { x: number; y: number }) =>
        direction === 'clockwise'
            ? { x: 1 - point.y, y: point.x }
            : { x: point.y, y: 1 - point.x };

    return elements.map((element): StrategyElement => {
        if (element.type === 'draw') {
            return {
                ...element,
                strokes: element.strokes.map((stroke) =>
                    stroke.map(rotatePoint),
                ),
            };
        }

        if (
            element.type === 'ability' &&
            element.shape === 'directional-rectangle'
        ) {
            return {
                ...element,
                ...rotatePoint(element),
                rotation:
                    (element.rotation ?? 0) +
                    (direction === 'clockwise' ? 90 : -90),
            };
        }

        if (
            element.type === 'ability' &&
            element.shape === 'path-wall' &&
            element.pathPoints
        ) {
            return {
                ...element,
                ...rotatePoint(element),
                pathPoints: element.pathPoints.map((point) =>
                    direction === 'clockwise'
                        ? { x: -point.y, y: point.x }
                        : { x: point.y, y: -point.x },
                ),
            };
        }

        return { ...element, ...rotatePoint(element) };
    });
}

function mapCallouts(data?: Record<string, unknown> | null) {
    if (!Array.isArray(data?.callouts)) {
        return [];
    }

    return data.callouts.filter(
        (callout): callout is StrategyMapCallout =>
            typeof callout === 'object' &&
            callout !== null &&
            typeof (callout as StrategyMapCallout).name === 'string' &&
            typeof (callout as StrategyMapCallout).x === 'number' &&
            typeof (callout as StrategyMapCallout).y === 'number',
    );
}

function defaultMapRotation(
    data?: Record<string, unknown> | null,
): MapRotation {
    const savedRotation = data?.default_rotation;

    if (
        savedRotation === 0 ||
        savedRotation === 90 ||
        savedRotation === 180 ||
        savedRotation === 270
    ) {
        return savedRotation;
    }

    const attackerSpawn = mapCallouts(data).find((callout) => {
        const name = callout.name.toLowerCase();

        return name.includes('attacker') && name.includes('spawn');
    });

    if (!attackerSpawn || attackerSpawn.y >= 0.7) {
        return 0;
    }

    if (attackerSpawn.x >= 0.7) {
        return 90;
    }

    if (attackerSpawn.x <= 0.3) {
        return 270;
    }

    return attackerSpawn.y <= 0.3 ? 180 : 0;
}

function mapMetersToNormalized(
    data: Record<string, unknown> | null | undefined,
    rotation: MapRotation,
) {
    const rawScale = data?.meters_to_normalized;
    const scale =
        typeof rawScale === 'object' && rawScale !== null
            ? (rawScale as Record<string, unknown>)
            : null;
    const x = typeof scale?.x === 'number' ? scale.x : 0.007;
    const y = typeof scale?.y === 'number' ? scale.y : 0.007;

    return rotation === 90 || rotation === 270 ? { x: y, y: x } : { x, y };
}

export default function StrategyModal({
    open,
    onClose,
    vodId,
    game,
    gameAssets,
    timestampId,
    currentTime,
    existingAnnotationId,
    leagueMapImageUrl,
    initialPayload,
    readOnly = false,
}: Props) {
    const initialMapAssetId =
        initialPayload?.renderer === 'valorant-2d'
            ? initialPayload.mapAssetId
            : (gameAssets.maps[0]?.id ?? 0);
    const initialMap =
        gameAssets.maps.find((map) => map.id === initialMapAssetId) ??
        gameAssets.maps[0];
    const [elements, setElements] = useState<StrategyElement[]>(
        payloadElements(initialPayload),
    );
    const [mapAssetId, setMapAssetId] = useState(initialMapAssetId);
    const [mapRotation, setMapRotation] = useState<MapRotation>(
        initialPayload?.renderer === 'valorant-2d'
            ? (initialPayload.mapRotation ?? 0)
            : defaultMapRotation(initialMap?.data),
    );
    const [showMapCallouts, setShowMapCallouts] = useState(true);
    const [saving, setSaving] = useState(false);
    const [loadedStrategyKey, setLoadedStrategyKey] = useState(
        `${game}:${existingAnnotationId ?? 'new'}`,
    );
    const renderer = initialPayload?.renderer;
    const mismatched =
        (game === 'valorant' &&
            renderer !== undefined &&
            renderer !== 'valorant-2d') ||
        (game === 'league_of_legends' && renderer?.startsWith('valorant'));
    const strategyKey = `${game}:${existingAnnotationId ?? 'new'}`;
    const selectedMap =
        gameAssets.maps.find((map) => map.id === mapAssetId) ??
        gameAssets.maps[0];
    const selectedMapCallouts = mapCallouts(selectedMap?.data);

    if (loadedStrategyKey !== strategyKey) {
        setLoadedStrategyKey(strategyKey);
        setElements(payloadElements(initialPayload));
        setMapAssetId(
            initialPayload?.renderer === 'valorant-2d'
                ? initialPayload.mapAssetId
                : (gameAssets.maps[0]?.id ?? 0),
        );
        setMapRotation(
            initialPayload?.renderer === 'valorant-2d'
                ? (initialPayload.mapRotation ?? 0)
                : defaultMapRotation(initialMap?.data),
        );
    }

    if (!open) {
        return null;
    }

    function handleSave() {
        const payload: LeagueStrategyPayload | ValorantStrategyPayload =
            game === 'valorant'
                ? {
                      renderer: 'valorant-2d',
                      schemaVersion: 1,
                      game: 'valorant',
                      mapAssetId,
                      mapRotation,
                      elements,
                  }
                : {
                      renderer: 'league-2d',
                      schemaVersion: 1,
                      game: 'league_of_legends',
                      elements,
                  };

        if (mismatched || (game === 'valorant' && !mapAssetId)) {
            return;
        }

        setSaving(true);
        const options = {
            preserveScroll: true,
            onFinish: () => {
                setSaving(false);
                onClose();
            },
        };

        if (existingAnnotationId) {
            router.patch(
                `/vods/${vodId}/annotations/${existingAnnotationId}`,
                { payload, frame_time_seconds: null },
                options,
            );

            return;
        }

        if (timestampId) {
            router.post(
                `/vods/${vodId}/annotations`,
                {
                    timestamp_id: timestampId,
                    type: 'strategy',
                    frame_time_seconds: null,
                    payload,
                },
                options,
            );

            return;
        }

        router.post(
            `/vods/${vodId}/strategy`,
            { time_seconds: currentTime ?? 0, payload },
            options,
        );
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="flex h-[96vh] w-[96vw] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0b0f] shadow-2xl">
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                    <div className="flex items-center gap-4">
                        <div>
                            <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                Strategy canvas
                            </span>
                            <h2 className="text-[15px] font-semibold text-[#f4f1f7]">
                                {getGameLabel(game)} Strategy
                            </h2>
                        </div>
                        {game === 'valorant' && gameAssets.maps.length > 0 && (
                            <label className="grid gap-1 text-[10px] tracking-wider text-[#6f6a80] uppercase">
                                Map
                                <select
                                    value={selectedMap?.id ?? ''}
                                    onChange={(event) => {
                                        const nextMapId = Number(
                                            event.target.value,
                                        );
                                        const nextMap = gameAssets.maps.find(
                                            (map) => map.id === nextMapId,
                                        );

                                        setMapAssetId(nextMapId);
                                        setMapRotation(
                                            defaultMapRotation(nextMap?.data),
                                        );
                                    }}
                                    className="h-8 min-w-36 rounded-lg border border-white/10 bg-[#15131b] px-2 text-xs text-white normal-case"
                                >
                                    {gameAssets.maps.map((map) => (
                                        <option key={map.id} value={map.id}>
                                            {map.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                        )}
                        {game === 'valorant' && selectedMap && (
                            <div className="flex items-center gap-1 self-end">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setElements((current) =>
                                            rotateElements(
                                                current,
                                                'counterclockwise',
                                            ),
                                        );
                                        setMapRotation(
                                            (current) =>
                                                ((current + 270) %
                                                    360) as MapRotation,
                                        );
                                    }}
                                    className="grid size-8 place-items-center rounded-lg border border-white/10 text-[#a8a2b6] hover:bg-white/5 hover:text-white"
                                    title="Rotate map 90° counterclockwise"
                                >
                                    <RotateCcw className="size-4" />
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setElements((current) =>
                                            rotateElements(
                                                current,
                                                'clockwise',
                                            ),
                                        );
                                        setMapRotation(
                                            (current) =>
                                                ((current + 90) %
                                                    360) as MapRotation,
                                        );
                                    }}
                                    className="grid size-8 place-items-center rounded-lg border border-white/10 text-[#a8a2b6] hover:bg-white/5 hover:text-white"
                                    title="Rotate map 90° clockwise"
                                >
                                    <RotateCw className="size-4" />
                                </button>
                                {selectedMapCallouts.length > 0 && (
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowMapCallouts(
                                                (shown) => !shown,
                                            )
                                        }
                                        className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] ${
                                            showMapCallouts
                                                ? 'border-[#fb2c4d]/40 bg-[#fb2c4d]/10 text-white'
                                                : 'border-white/10 text-[#a8a2b6]'
                                        }`}
                                        title="Show or hide map callouts"
                                    >
                                        <MapPin className="size-3.5" />
                                        Callouts
                                    </button>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={
                                    saving ||
                                    mismatched ||
                                    (game === 'valorant' &&
                                        (!selectedMap ||
                                            !selectedMap.image_url))
                                }
                                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-3 py-1.5 text-[13px] font-medium text-white shadow-lg shadow-[#fb2c4d]/40 disabled:opacity-50"
                            >
                                {saving
                                    ? 'Saving…'
                                    : existingAnnotationId
                                      ? 'Update strategy'
                                      : 'Save strategy'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="grid size-8 place-items-center rounded-full text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                </div>

                <div className="min-h-0 flex-1">
                    {mismatched ? (
                        <div className="grid h-full place-items-center p-8 text-center text-[#ffb13d]">
                            This saved strategy uses the retired 3D renderer and
                            cannot be opened as a 2D strategy.
                        </div>
                    ) : game === 'valorant' &&
                      (!selectedMap || !selectedMap.image_url) ? (
                        <div className="grid h-full place-items-center p-8 text-center">
                            <div>
                                <p className="font-semibold text-white">
                                    {selectedMap
                                        ? 'Map reference unavailable'
                                        : 'No Valorant maps available'}
                                </p>
                                <p className="mt-2 text-sm text-[#a8a2b6]">
                                    Run php artisan valorant:sync-assets to
                                    download Valorant map references.
                                </p>
                            </div>
                        </div>
                    ) : (
                        <StrategyCanvas
                            key={`${game}:${selectedMap?.id ?? 'league'}:${mapRotation}`}
                            mapImageUrl={
                                game === 'valorant'
                                    ? (selectedMap?.image_url ?? '')
                                    : leagueMapImageUrl
                            }
                            championAssets={gameAssets.characters}
                            initialElements={elements}
                            readOnly={readOnly}
                            onChange={setElements}
                            characterLabel={
                                game === 'valorant' ? 'Agent' : 'Champion'
                            }
                            teamLabels={
                                game === 'valorant'
                                    ? {
                                          blue: 'Defender',
                                          red: 'Attacker',
                                      }
                                    : { blue: 'Blue', red: 'Red' }
                            }
                            defaultTeam={game === 'valorant' ? 'red' : 'blue'}
                            showWards={game === 'league_of_legends'}
                            auxiliaryAssets={
                                game === 'valorant' ? gameAssets.auxiliary : []
                            }
                            auxiliaryLabel="Ability"
                            groupAuxiliaryByCharacter={game === 'valorant'}
                            mapRotation={mapRotation}
                            mapMetersToNormalized={mapMetersToNormalized(
                                selectedMap?.data,
                                mapRotation,
                            )}
                            mapCallouts={selectedMapCallouts}
                            showMapCallouts={
                                game === 'valorant' && showMapCallouts
                            }
                        />
                    )}
                </div>
            </div>
        </div>
    );
}
