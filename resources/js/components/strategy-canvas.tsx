import {
    Eraser,
    MapPin,
    MessageSquare,
    Pencil,
    Search,
    Shield,
    Trash2,
    Undo2,
    X,
    Zap,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { cn } from '@/lib/utils';
import type { GameAsset } from '@/types';

export type StrategyElement =
    | {
          type: 'icon';
          id: string;
          assetId: number;
          x: number;
          y: number;
          team: 'blue' | 'red';
          imageUrl: string;
      }
    | {
          type: 'draw';
          id: string;
          strokes: Array<Array<{ x: number; y: number }>>;
          color: string;
          width: number;
      }
    | {
          type: 'ability';
          id: string;
          assetId: number;
          x: number;
          y: number;
          imageUrl: string;
          shape?:
              | 'directional-rectangle'
              | 'range-circle'
              | 'area-circle'
              | 'path-wall';
          rotation?: number;
          widthMeters?: number;
          lengthMeters?: number;
          minLengthMeters?: number;
          maxLengthMeters?: number;
          startOffsetMeters?: number;
          adjustableLength?: boolean;
          segments?: number;
          visualVariant?: 'wall' | 'parallel-walls';
          diameterNormalized?: number;
          radiusMeters?: number;
          innerRadiusMeters?: number;
          overlayColor?: string;
          areaVariant?: 'smoke' | 'hazard' | 'control';
          measurementSource?:
              | 'riot-patch'
              | 'game-files'
              | 'valoplant'
              | 'measured';
          pivot?: 'start' | 'center';
          pathPoints?: Array<{ x: number; y: number }>;
          infiniteLine?: boolean;
      }
    | {
          type: 'ward';
          id: string;
          x: number;
          y: number;
          wardType: 'control' | 'stealth' | 'totem';
      }
    | {
          type: 'callout';
          id: string;
          x: number;
          y: number;
          text: string;
          color: string;
      };

export type MapRotation = 0 | 90 | 180 | 270;

export type StrategyMapCallout = {
    name: string;
    x: number;
    y: number;
};

type Tool = 'icon' | 'ability' | 'draw' | 'ward' | 'callout';
type PlaceableAssetKind = 'agent' | 'ability';

type MapMetersToNormalized = {
    x: number;
    y: number;
};

const teamColors = {
    blue: '#3b82f6',
    red: '#ef4444',
};

const wardColors = {
    control: '#a78bfa',
    stealth: '#2fd6a6',
    totem: '#fbbf24',
};

const drawColors = [
    '#ef4444',
    '#3b82f6',
    '#22c55e',
    '#f59e0b',
    '#a855f7',
    '#ec4899',
    '#06b6d4',
    '#ffffff',
];

const drawWidths = [2, 4, 6, 8];

function uid() {
    return Math.random().toString(36).slice(2, 9);
}

function isEditableEventTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) {
        return false;
    }

    return (
        target instanceof HTMLInputElement ||
        target instanceof HTMLTextAreaElement ||
        target.isContentEditable
    );
}

function normalizePoint(
    contentEl: HTMLElement,
    clientX: number,
    clientY: number,
) {
    const rect = contentEl.getBoundingClientRect();

    return {
        x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
}

function rotatePoint(point: { x: number; y: number }, rotation: MapRotation) {
    if (rotation === 90) {
        return { x: 1 - point.y, y: point.x };
    }

    if (rotation === 180) {
        return { x: 1 - point.x, y: 1 - point.y };
    }

    if (rotation === 270) {
        return { x: point.y, y: 1 - point.x };
    }

    return point;
}

function abilityOverlay(asset: GameAsset) {
    const overlay = asset.data?.overlay;

    if (
        typeof overlay === 'object' &&
        overlay !== null &&
        (overlay as Record<string, unknown>).type === 'area-circle' &&
        typeof (overlay as Record<string, unknown>).radius_meters === 'number'
    ) {
        const areaOverlay = overlay as Record<string, unknown>;

        return {
            shape: 'area-circle' as const,
            radiusMeters: areaOverlay.radius_meters as number,
            innerRadiusMeters:
                typeof areaOverlay.inner_radius_meters === 'number'
                    ? areaOverlay.inner_radius_meters
                    : undefined,
            overlayColor:
                typeof areaOverlay.color === 'string'
                    ? areaOverlay.color
                    : '#8da2b8',
            areaVariant:
                areaOverlay.visual_variant === 'hazard'
                    ? ('hazard' as const)
                    : areaOverlay.visual_variant === 'control'
                      ? ('control' as const)
                      : ('smoke' as const),
            measurementSource:
                areaOverlay.measurement_source === 'riot-patch' ||
                areaOverlay.measurement_source === 'game-files' ||
                areaOverlay.measurement_source === 'valoplant' ||
                areaOverlay.measurement_source === 'measured'
                    ? (areaOverlay.measurement_source as
                          | 'riot-patch'
                          | 'game-files'
                          | 'valoplant'
                          | 'measured')
                    : undefined,
        };
    }

    if (
        typeof overlay === 'object' &&
        overlay !== null &&
        (overlay as Record<string, unknown>).type === 'path-wall' &&
        typeof (overlay as Record<string, unknown>).width_meters === 'number'
    ) {
        const pathOverlay = overlay as Record<string, unknown>;

        return {
            shape: 'path-wall' as const,
            widthMeters: pathOverlay.width_meters as number,
            maxLengthMeters:
                typeof pathOverlay.max_length_meters === 'number'
                    ? pathOverlay.max_length_meters
                    : undefined,
            minLengthMeters:
                typeof pathOverlay.min_length_meters === 'number'
                    ? pathOverlay.min_length_meters
                    : undefined,
            infiniteLine: pathOverlay.infinite_line === true,
        };
    }

    if (
        typeof overlay === 'object' &&
        overlay !== null &&
        (overlay as Record<string, unknown>).type === 'range-circle' &&
        typeof (overlay as Record<string, unknown>).diameter_normalized ===
            'number'
    ) {
        return {
            shape: 'range-circle' as const,
            diameterNormalized: (overlay as Record<string, number>)
                .diameter_normalized,
        };
    }

    if (
        typeof overlay === 'object' &&
        overlay !== null &&
        (overlay as Record<string, unknown>).type === 'directional-rectangle' &&
        typeof (overlay as Record<string, unknown>).width_meters === 'number' &&
        typeof (overlay as Record<string, unknown>).length_meters === 'number'
    ) {
        const directionalOverlay = overlay as Record<string, unknown>;
        const maxLength =
            typeof directionalOverlay.max_length_meters === 'number'
                ? directionalOverlay.max_length_meters
                : (directionalOverlay.length_meters as number);

        return {
            shape: 'directional-rectangle' as const,
            rotation: 0,
            widthMeters: (overlay as Record<string, number>).width_meters,
            lengthMeters: maxLength,
            minLengthMeters:
                typeof directionalOverlay.min_length_meters === 'number'
                    ? directionalOverlay.min_length_meters
                    : undefined,
            maxLengthMeters: maxLength,
            startOffsetMeters:
                typeof directionalOverlay.start_offset_meters === 'number'
                    ? directionalOverlay.start_offset_meters
                    : undefined,
            adjustableLength: directionalOverlay.adjustable_length === true,
            segments:
                typeof directionalOverlay.segments === 'number'
                    ? directionalOverlay.segments
                    : undefined,
            visualVariant:
                directionalOverlay.visual_variant === 'wall'
                    ? ('wall' as const)
                    : directionalOverlay.visual_variant === 'parallel-walls'
                      ? ('parallel-walls' as const)
                      : undefined,
            pivot:
                directionalOverlay.pivot === 'center'
                    ? ('center' as const)
                    : ('start' as const),
        };
    }

    if (
        asset.data?.agent_name === 'Breach' &&
        asset.name.endsWith('Rolling Thunder')
    ) {
        return {
            shape: 'directional-rectangle' as const,
            rotation: 0,
            widthMeters: 18,
            lengthMeters: 32,
            pivot: 'start' as const,
        };
    }

    return {};
}

type AbilityElement = Extract<StrategyElement, { type: 'ability' }>;
type Point = { x: number; y: number };

function absolutePathPoints(ability: AbilityElement) {
    return (ability.pathPoints ?? []).map((point) => ({
        x: ability.x + point.x,
        y: ability.y + point.y,
    }));
}

function quadraticPathPoints(points: Point[], steps = 32) {
    if (points.length < 3) {
        return points;
    }

    const [start, control, end] = points;

    return Array.from({ length: steps + 1 }, (_, index) => {
        const t = index / steps;
        const inverse = 1 - t;

        return {
            x:
                inverse * inverse * start.x +
                2 * inverse * t * control.x +
                t * t * end.x,
            y:
                inverse * inverse * start.y +
                2 * inverse * t * control.y +
                t * t * end.y,
        };
    });
}

function extendedLinePoints(points: Point[]) {
    if (points.length < 2) {
        return points;
    }

    const [start, directionPoint] = points;
    const dx = directionPoint.x - start.x;
    const dy = directionPoint.y - start.y;
    const magnitude = Math.hypot(dx, dy) || 1;
    const unitX = dx / magnitude;
    const unitY = dy / magnitude;

    return [
        { x: start.x - unitX * 2, y: start.y - unitY * 2 },
        { x: start.x + unitX * 2, y: start.y + unitY * 2 },
    ];
}

function pathWallRenderPoints(ability: AbilityElement) {
    const points = absolutePathPoints(ability);

    return ability.infiniteLine
        ? extendedLinePoints(points)
        : quadraticPathPoints(points);
}

function pathLengthMeters(points: Point[], mapScale: MapMetersToNormalized) {
    return points.slice(1).reduce((length, point, index) => {
        const previous = points[index];

        return (
            length +
            Math.hypot(
                (point.x - previous.x) / mapScale.x,
                (point.y - previous.y) / mapScale.y,
            )
        );
    }, 0);
}

function constrainCurvedPathPoint(
    points: Point[],
    index: number,
    candidate: Point,
    maxLengthMeters: number,
    mapScale: MapMetersToNormalized,
) {
    const attempted = points.map((point, pointIndex) =>
        pointIndex === index ? candidate : point,
    );

    if (
        pathLengthMeters(quadraticPathPoints(attempted, 64), mapScale) <=
        maxLengthMeters
    ) {
        return attempted;
    }

    if (index === 1 && points.length >= 3) {
        const origin = points[0];
        const endpoint = points[2];
        let minimum = 0;
        let maximum = 1;
        let constrainedEndpoint = origin;

        for (let iteration = 0; iteration < 24; iteration += 1) {
            const amount = (minimum + maximum) / 2;
            const trialEndpoint = {
                x: origin.x + (endpoint.x - origin.x) * amount,
                y: origin.y + (endpoint.y - origin.y) * amount,
            };
            const trial = [origin, candidate, trialEndpoint];

            if (
                pathLengthMeters(quadraticPathPoints(trial, 64), mapScale) <=
                maxLengthMeters
            ) {
                minimum = amount;
                constrainedEndpoint = trialEndpoint;
            } else {
                maximum = amount;
            }
        }

        if (minimum > 0) {
            return [origin, candidate, constrainedEndpoint];
        }
    }

    const origin = points[0];
    let minimum = 0;
    let maximum = 1;
    let constrained = origin;

    for (let iteration = 0; iteration < 24; iteration += 1) {
        const amount = (minimum + maximum) / 2;
        const interpolated = {
            x: origin.x + (candidate.x - origin.x) * amount,
            y: origin.y + (candidate.y - origin.y) * amount,
        };
        const trial = points.map((point, pointIndex) =>
            pointIndex === index ? interpolated : point,
        );

        if (
            pathLengthMeters(quadraticPathPoints(trial, 64), mapScale) <=
            maxLengthMeters
        ) {
            minimum = amount;
            constrained = interpolated;
        } else {
            maximum = amount;
        }
    }

    return points.map((point, pointIndex) =>
        pointIndex === index ? constrained : point,
    );
}

function enforceMinimumCurvedPathLength(
    points: Point[],
    previousPoints: Point[],
    minLengthMeters: number,
    mapScale: MapMetersToNormalized,
) {
    if (
        points.length < 3 ||
        pathLengthMeters(quadraticPathPoints(points, 64), mapScale) >=
            minLengthMeters
    ) {
        return points;
    }

    const origin = points[0];
    const endpoint = points[2];
    const previousEndpoint = previousPoints[2] ?? origin;
    let dxMeters = (endpoint.x - origin.x) / mapScale.x;
    let dyMeters = (endpoint.y - origin.y) / mapScale.y;
    let magnitude = Math.hypot(dxMeters, dyMeters);

    if (!magnitude) {
        dxMeters = (previousEndpoint.x - origin.x) / mapScale.x;
        dyMeters = (previousEndpoint.y - origin.y) / mapScale.y;
        magnitude = Math.hypot(dxMeters, dyMeters) || 1;
    }

    return [
        origin,
        points[1],
        {
            x: origin.x + (dxMeters / magnitude) * minLengthMeters * mapScale.x,
            y: origin.y + (dyMeters / magnitude) * minLengthMeters * mapScale.y,
        },
    ];
}

function distanceToSegment(point: Point, start: Point, end: Point) {
    const dx = end.x - start.x;
    const dy = end.y - start.y;
    const denominator = dx * dx + dy * dy;
    const amount = denominator
        ? Math.max(
              0,
              Math.min(
                  1,
                  ((point.x - start.x) * dx + (point.y - start.y) * dy) /
                      denominator,
              ),
          )
        : 0;

    return Math.hypot(
        point.x - (start.x + amount * dx),
        point.y - (start.y + amount * dy),
    );
}

function directionalAbilityCenter(
    ability: Extract<StrategyElement, { type: 'ability' }>,
    mapScale: MapMetersToNormalized,
) {
    if (ability.pivot !== 'start') {
        return { x: ability.x, y: ability.y };
    }

    const angle = (((ability.rotation ?? 0) - 90) * Math.PI) / 180;
    const halfLength = (ability.lengthMeters ?? 0) * 0.5;
    const centerDistance = (ability.startOffsetMeters ?? 0) + halfLength;

    return {
        x: ability.x + Math.cos(angle) * centerDistance * mapScale.x,
        y: ability.y + Math.sin(angle) * centerDistance * mapScale.y,
    };
}

function abilityEndpoint(
    ability: Extract<StrategyElement, { type: 'ability' }>,
    mapScale: MapMetersToNormalized,
) {
    const angle = (((ability.rotation ?? 0) - 90) * Math.PI) / 180;
    const distance =
        (ability.startOffsetMeters ?? 0) + (ability.lengthMeters ?? 0);

    return {
        x: ability.x + Math.cos(angle) * distance * mapScale.x,
        y: ability.y + Math.sin(angle) * distance * mapScale.y,
    };
}

function abilityControlPoint(
    ability: Extract<StrategyElement, { type: 'ability' }>,
    mapScale: MapMetersToNormalized,
) {
    if (ability.pivot === 'start' || ability.pivot === 'center') {
        return { x: ability.x, y: ability.y };
    }

    const angle = (((ability.rotation ?? 0) + 90) * Math.PI) / 180;
    const halfLength = (ability.lengthMeters ?? 0) * 0.5;

    return {
        x: ability.x + Math.cos(angle) * (halfLength * mapScale.x + 0.025),
        y: ability.y + Math.sin(angle) * (halfLength * mapScale.y + 0.025),
    };
}

type Props = {
    mapImageUrl: string;
    championAssets: GameAsset[];
    initialElements?: StrategyElement[];
    readOnly?: boolean;
    onChange?: (elements: StrategyElement[]) => void;
    characterLabel?: string;
    teamLabels?: Record<'blue' | 'red', string>;
    defaultTeam?: 'blue' | 'red';
    showWards?: boolean;
    auxiliaryAssets?: GameAsset[];
    auxiliaryLabel?: string;
    groupAuxiliaryByCharacter?: boolean;
    mapMetersToNormalized?: MapMetersToNormalized;
    mapRotation?: MapRotation;
    mapCallouts?: StrategyMapCallout[];
    showMapCallouts?: boolean;
};

export default function StrategyCanvas({
    mapImageUrl,
    championAssets,
    initialElements = [],
    readOnly = false,
    onChange,
    characterLabel = 'Champion',
    teamLabels = { blue: 'Blue', red: 'Red' },
    defaultTeam = 'blue',
    showWards = true,
    auxiliaryAssets = [],
    auxiliaryLabel = 'Ability',
    groupAuxiliaryByCharacter = false,
    mapMetersToNormalized = { x: 0.007, y: 0.007 },
    mapRotation = 0,
    mapCallouts = [],
    showMapCallouts = false,
}: Props) {
    const wrapperRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const [imageAspect, setImageAspect] = useState<number | null>(null);
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const panOriginRef = useRef({ x: 0, y: 0 });
    const [tool, setTool] = useState<Tool>('icon');
    const [elements, setElements] =
        useState<StrategyElement[]>(initialElements);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [rotatingId, setRotatingId] = useState<string | null>(null);
    const [resizingId, setResizingId] = useState<string | null>(null);
    const [editingPathPoint, setEditingPathPoint] = useState<{
        id: string;
        index: number;
    } | null>(null);
    const [activeStroke, setActiveStroke] = useState<Array<{
        x: number;
        y: number;
    }> | null>(null);
    const [placingTeam, setPlacingTeam] = useState<'blue' | 'red'>(defaultTeam);
    const [placingWardType, setPlacingWardType] = useState<
        'control' | 'stealth' | 'totem'
    >('control');
    const [placingChampionId, setPlacingChampionId] = useState<number | null>(
        null,
    );
    const [placingAbilityId, setPlacingAbilityId] = useState<number | null>(
        null,
    );
    const [contextualCharacterId, setContextualCharacterId] = useState<
        number | null
    >(null);
    const [drawColor, setDrawColor] = useState(drawColors[0]);
    const [drawWidth, setDrawWidth] = useState(4);
    const [calloutIndex, setCalloutIndex] = useState(1);
    const [editingCalloutId, setEditingCalloutId] = useState<string | null>(
        null,
    );
    const [championQuery, setChampionQuery] = useState('');
    const [abilityQuery, setAbilityQuery] = useState('');

    // History for undo
    const historyRef = useRef<StrategyElement[][]>([initialElements]);
    const historyIndexRef = useRef(0);
    const [canUndo, setCanUndo] = useState(false);
    const elementsRef = useRef(elements);
    const activeStrokeRef = useRef<Array<{ x: number; y: number }> | null>(
        null,
    );
    const hasDraggedRef = useRef(false);
    useEffect(() => {
        elementsRef.current = elements;
    }, [elements]);

    function commit(next: StrategyElement[]) {
        historyRef.current = historyRef.current.slice(
            0,
            historyIndexRef.current + 1,
        );
        historyRef.current.push(next);
        historyIndexRef.current += 1;
        setCanUndo(true);
        elementsRef.current = next;
        setElements(next);
    }

    function undo() {
        if (historyIndexRef.current > 0) {
            historyIndexRef.current -= 1;
            const previous = [...historyRef.current[historyIndexRef.current]];

            elementsRef.current = previous;
            setElements(previous);
            setCanUndo(historyIndexRef.current > 0);
            setSelectedId(null);
            setActiveStroke(null);
            activeStrokeRef.current = null;
            setEditingCalloutId(null);
        }
    }

    function clearByType(type: StrategyElement['type']) {
        commit(elementsRef.current.filter((el) => el.type !== type));
        setSelectedId(null);
    }

    function placeAsset(
        kind: PlaceableAssetKind,
        assetId: number,
        point: { x: number; y: number },
    ) {
        if (kind === 'agent') {
            const agent = championAssets.find((asset) => asset.id === assetId);

            if (!agent) {
                return;
            }

            const id = uid();

            commit([
                ...elementsRef.current,
                {
                    type: 'icon',
                    id,
                    assetId: agent.id,
                    x: point.x,
                    y: point.y,
                    team: placingTeam,
                    imageUrl: agent.image_url ?? '',
                },
            ]);
            setSelectedId(id);
            setTool('icon');

            return;
        }

        const ability = auxiliaryAssets.find((asset) => asset.id === assetId);

        if (!ability) {
            return;
        }

        const id = uid();

        const overlay = abilityOverlay(ability);
        const pathPoints =
            overlay.shape === 'path-wall'
                ? overlay.infiniteLine
                    ? [
                          { x: 0, y: 0 },
                          { x: 0, y: -0.12 },
                      ]
                    : [
                          { x: 0, y: 0 },
                          {
                              x: 0,
                              y:
                                  -(
                                      (overlay.maxLengthMeters ?? 21) *
                                      mapMetersToNormalized.y
                                  ) / 2,
                          },
                          {
                              x: 0,
                              y:
                                  -(overlay.maxLengthMeters ?? 21) *
                                  mapMetersToNormalized.y,
                          },
                      ]
                : undefined;

        commit([
            ...elementsRef.current,
            {
                type: 'ability',
                id,
                assetId: ability.id,
                x: point.x,
                y: point.y,
                imageUrl: ability.image_url ?? '',
                ...overlay,
                ...(pathPoints ? { pathPoints } : {}),
            },
        ]);
        setSelectedId(id);
        setTool('ability');
    }

    useEffect(() => {
        onChange?.(elements);
    }, [elements, onChange]);

    function elementAtPoint(point: { x: number; y: number }) {
        return [...elements].reverse().find((element) => {
            if (element.type === 'draw') {
                return element.strokes.some((stroke) =>
                    stroke.some(
                        (strokePoint) =>
                            Math.hypot(
                                point.x - strokePoint.x,
                                point.y - strokePoint.y,
                            ) < 0.02,
                    ),
                );
            }

            if (
                element.type === 'ability' &&
                element.shape === 'path-wall' &&
                element.pathPoints
            ) {
                const points = pathWallRenderPoints(element);
                const hitWidth = Math.max(
                    0.015,
                    ((element.widthMeters ?? 1) *
                        (mapMetersToNormalized.x + mapMetersToNormalized.y)) /
                        4,
                );

                return points
                    .slice(1)
                    .some(
                        (end, index) =>
                            distanceToSegment(point, points[index], end) <=
                            hitWidth,
                    );
            }

            if (
                element.type === 'ability' &&
                element.shape === 'area-circle' &&
                element.radiusMeters
            ) {
                const radiusX = element.radiusMeters * mapMetersToNormalized.x;
                const radiusY = element.radiusMeters * mapMetersToNormalized.y;

                return (
                    ((point.x - element.x) / radiusX) ** 2 +
                        ((point.y - element.y) / radiusY) ** 2 <=
                    1
                );
            }

            if (
                element.type === 'ability' &&
                element.shape === 'directional-rectangle' &&
                element.widthMeters &&
                element.lengthMeters
            ) {
                const center = directionalAbilityCenter(
                    element,
                    mapMetersToNormalized,
                );
                const dx = point.x - center.x;
                const dy = point.y - center.y;
                const angle = -((element.rotation ?? 0) * Math.PI) / 180;
                const localX = dx * Math.cos(angle) - dy * Math.sin(angle);
                const localY = dx * Math.sin(angle) + dy * Math.cos(angle);

                return (
                    Math.abs(localX) <=
                        (element.widthMeters * mapMetersToNormalized.x) / 2 &&
                    Math.abs(localY) <=
                        (element.lengthMeters * mapMetersToNormalized.y) / 2
                );
            }

            if (
                element.type === 'ability' &&
                element.shape === 'range-circle' &&
                element.diameterNormalized
            ) {
                const radius = element.diameterNormalized / 2;

                return (
                    ((point.x - element.x) / radius) ** 2 +
                        ((point.y - element.y) / radius) ** 2 <=
                    1
                );
            }

            const dx = point.x - element.x;
            const dy = point.y - element.y;

            return Math.hypot(dx, dy) < 0.075;
        });
    }

    // Keyboard shortcuts
    useEffect(() => {
        function onKeyDown(e: KeyboardEvent) {
            if (readOnly) {
                return;
            }

            const isEditingText = isEditableEventTarget(e.target);

            if (e.key === 'Escape') {
                if (editingCalloutId) {
                    setEditingCalloutId(null);

                    return;
                }

                if (activeStroke) {
                    setActiveStroke(null);
                    activeStrokeRef.current = null;

                    return;
                }

                if (selectedId) {
                    setSelectedId(null);

                    return;
                }

                setTool('icon');
            }

            if (
                !isEditingText &&
                (e.key === 'Delete' || e.key === 'Backspace') &&
                selectedId
            ) {
                e.preventDefault();
                commit(
                    elementsRef.current.filter((el) => el.id !== selectedId),
                );
                setSelectedId(null);
            }

            if (
                !isEditingText &&
                (e.ctrlKey || e.metaKey) &&
                e.key.toLowerCase() === 'z' &&
                !e.shiftKey
            ) {
                e.preventDefault();

                if (e.repeat) {
                    return;
                }

                undo();
            }
        }

        window.addEventListener('keydown', onKeyDown);

        return () => window.removeEventListener('keydown', onKeyDown);
    }, [readOnly, editingCalloutId, activeStroke, selectedId]);

    function handlePointerDown(e: React.PointerEvent) {
        if (readOnly || !contentRef.current) {
            return;
        }

        if (editingCalloutId) {
            return;
        }

        // Right-click drag to pan
        if (e.button === 2) {
            e.preventDefault();
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsPanning(true);
            panStartRef.current = { x: e.clientX, y: e.clientY };
            panOriginRef.current = { ...pan };

            return;
        }

        const pt = normalizePoint(contentRef.current, e.clientX, e.clientY);

        if (tool === 'draw') {
            activeStrokeRef.current = [pt];
            setActiveStroke([pt]);
            e.currentTarget.setPointerCapture(e.pointerId);

            return;
        }

        if (tool === 'ward') {
            const el: StrategyElement = {
                type: 'ward',
                id: uid(),
                x: pt.x,
                y: pt.y,
                wardType: placingWardType,
            };
            commit([...elementsRef.current, el]);

            return;
        }

        if (tool === 'callout') {
            const el: StrategyElement = {
                type: 'callout',
                id: uid(),
                x: pt.x,
                y: pt.y,
                text: String(calloutIndex),
                color: '#ffffff',
            };
            commit([...elementsRef.current, el]);
            setCalloutIndex((n) => n + 1);

            return;
        }

        if (tool === 'icon' || tool === 'ability') {
            const selectedPathAbility = elements.find(
                (element) =>
                    element.id === selectedId &&
                    element.type === 'ability' &&
                    element.shape === 'path-wall',
            );

            if (
                selectedPathAbility?.type === 'ability' &&
                selectedPathAbility.pathPoints
            ) {
                const pathPoints = absolutePathPoints(selectedPathAbility);
                const handleIndex = pathPoints.findIndex(
                    (point) =>
                        Math.hypot(pt.x - point.x, pt.y - point.y) < 0.035,
                );

                if (handleIndex >= 0) {
                    if (handleIndex === 0) {
                        setDraggingId(selectedPathAbility.id);
                    } else {
                        setEditingPathPoint({
                            id: selectedPathAbility.id,
                            index: handleIndex,
                        });
                    }

                    hasDraggedRef.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);

                    return;
                }
            }

            const selectedAbility = elements.find(
                (element) =>
                    element.id === selectedId &&
                    element.type === 'ability' &&
                    element.shape === 'directional-rectangle',
            );

            if (selectedAbility?.type === 'ability') {
                const controlPoint = abilityControlPoint(
                    selectedAbility,
                    mapMetersToNormalized,
                );
                const controlDistance = Math.hypot(
                    pt.x - controlPoint.x,
                    pt.y - controlPoint.y,
                );

                if (controlDistance < 0.035) {
                    if (
                        selectedAbility.pivot === 'start' ||
                        selectedAbility.pivot === 'center'
                    ) {
                        setDraggingId(selectedAbility.id);
                    } else {
                        setRotatingId(selectedAbility.id);
                    }

                    hasDraggedRef.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);

                    return;
                }

                if (selectedAbility.adjustableLength) {
                    const endpoint = abilityEndpoint(
                        selectedAbility,
                        mapMetersToNormalized,
                    );
                    const endpointDistance = Math.hypot(
                        pt.x - endpoint.x,
                        pt.y - endpoint.y,
                    );

                    if (endpointDistance < 0.035) {
                        setResizingId(selectedAbility.id);
                        hasDraggedRef.current = false;
                        e.currentTarget.setPointerCapture(e.pointerId);

                        return;
                    }
                }
            }

            const clicked = elementAtPoint(pt);

            if (clicked) {
                setSelectedId(clicked.id);

                if (
                    clicked.type === 'ability' &&
                    clicked.shape === 'directional-rectangle' &&
                    (clicked.pivot === 'start' || clicked.pivot === 'center')
                ) {
                    setRotatingId(clicked.id);
                    hasDraggedRef.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);
                } else if (clicked.type !== 'draw') {
                    setDraggingId(clicked.id);
                    hasDraggedRef.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);
                }
            } else {
                setSelectedId(null);
            }
        }
    }

    function handleAssetDrop(event: React.DragEvent<HTMLDivElement>) {
        event.preventDefault();

        if (readOnly || !contentRef.current) {
            return;
        }

        const serialized = event.dataTransfer.getData(
            'application/x-vod-strategy-asset',
        );

        try {
            const dragged = JSON.parse(serialized) as {
                kind: PlaceableAssetKind;
                assetId: number;
            };
            const point = normalizePoint(
                contentRef.current,
                event.clientX,
                event.clientY,
            );

            if (!['agent', 'ability'].includes(dragged.kind)) {
                return;
            }

            placeAsset(dragged.kind, dragged.assetId, point);
        } catch {
            // Ignore unrelated browser drag payloads.
        }
    }

    const handlePointerMove = useCallback(
        (e: React.PointerEvent) => {
            if (!contentRef.current) {
                return;
            }

            if (isPanning) {
                const dx = e.clientX - panStartRef.current.x;
                const dy = e.clientY - panStartRef.current.y;
                setPan({
                    x: panOriginRef.current.x + dx,
                    y: panOriginRef.current.y + dy,
                });

                return;
            }

            if (tool === 'draw' && activeStrokeRef.current) {
                const pt = normalizePoint(
                    contentRef.current,
                    e.clientX,
                    e.clientY,
                );
                setActiveStroke((prev) => {
                    if (!prev) {
                        return prev;
                    }

                    const next = [...prev, pt];

                    activeStrokeRef.current = next;

                    return next;
                });

                return;
            }

            if (rotatingId) {
                const point = normalizePoint(
                    contentRef.current,
                    e.clientX,
                    e.clientY,
                );
                setElements((previous) => {
                    const next = previous.map((element) => {
                        if (
                            element.id !== rotatingId ||
                            element.type !== 'ability' ||
                            element.shape !== 'directional-rectangle'
                        ) {
                            return element;
                        }

                        const rotationOffset =
                            element.pivot === 'start' ? 90 : -90;
                        const rotation =
                            (Math.atan2(
                                point.y - element.y,
                                point.x - element.x,
                            ) *
                                180) /
                                Math.PI +
                            rotationOffset;

                        return { ...element, rotation };
                    });

                    elementsRef.current = next;
                    hasDraggedRef.current = true;

                    return next;
                });

                return;
            }

            if (resizingId) {
                const point = normalizePoint(
                    contentRef.current,
                    e.clientX,
                    e.clientY,
                );
                setElements((previous) => {
                    const next = previous.map((element) => {
                        if (
                            element.id !== resizingId ||
                            element.type !== 'ability' ||
                            element.shape !== 'directional-rectangle' ||
                            !element.adjustableLength
                        ) {
                            return element;
                        }

                        const angle =
                            (((element.rotation ?? 0) - 90) * Math.PI) / 180;
                        const distanceAlongHeading =
                            ((point.x - element.x) / mapMetersToNormalized.x) *
                                Math.cos(angle) +
                            ((point.y - element.y) / mapMetersToNormalized.y) *
                                Math.sin(angle) -
                            (element.startOffsetMeters ?? 0);
                        const minimum = element.minLengthMeters ?? 0;
                        const maximum =
                            element.maxLengthMeters ??
                            element.lengthMeters ??
                            minimum;
                        const lengthMeters = Math.max(
                            minimum,
                            Math.min(maximum, distanceAlongHeading),
                        );

                        return { ...element, lengthMeters };
                    });

                    elementsRef.current = next;
                    hasDraggedRef.current = true;

                    return next;
                });

                return;
            }

            if (editingPathPoint) {
                const point = normalizePoint(
                    contentRef.current,
                    e.clientX,
                    e.clientY,
                );
                setElements((previous) => {
                    const next = previous.map((element) => {
                        if (
                            element.id !== editingPathPoint.id ||
                            element.type !== 'ability' ||
                            element.shape !== 'path-wall' ||
                            !element.pathPoints
                        ) {
                            return element;
                        }

                        const rawCandidate = {
                            x: point.x - element.x,
                            y: point.y - element.y,
                        };
                        const candidate =
                            element.infiniteLine &&
                            Math.hypot(rawCandidate.x, rawCandidate.y) < 0.015
                                ? element.pathPoints[editingPathPoint.index]
                                : rawCandidate;
                        let pathPoints =
                            element.maxLengthMeters && !element.infiniteLine
                                ? constrainCurvedPathPoint(
                                      element.pathPoints,
                                      editingPathPoint.index,
                                      candidate,
                                      element.maxLengthMeters,
                                      mapMetersToNormalized,
                                  )
                                : element.pathPoints.map(
                                      (pathPoint, pointIndex) =>
                                          pointIndex === editingPathPoint.index
                                              ? candidate
                                              : pathPoint,
                                  );

                        if (
                            element.minLengthMeters &&
                            !element.infiniteLine &&
                            editingPathPoint.index ===
                                element.pathPoints.length - 1
                        ) {
                            pathPoints = enforceMinimumCurvedPathLength(
                                pathPoints,
                                element.pathPoints,
                                element.minLengthMeters,
                                mapMetersToNormalized,
                            );
                        }

                        return { ...element, pathPoints };
                    });

                    elementsRef.current = next;
                    hasDraggedRef.current = true;

                    return next;
                });

                return;
            }

            if (!draggingId) {
                return;
            }

            const pt = normalizePoint(contentRef.current, e.clientX, e.clientY);
            setElements((prev) => {
                const next = prev.map((el) =>
                    el.id === draggingId && el.type !== 'draw'
                        ? { ...el, x: pt.x, y: pt.y }
                        : el,
                );

                elementsRef.current = next;
                hasDraggedRef.current = true;

                return next;
            });
        },
        [
            tool,
            draggingId,
            rotatingId,
            resizingId,
            editingPathPoint,
            isPanning,
            mapMetersToNormalized,
        ],
    );

    const handlePointerUp = useCallback(
        (e: React.PointerEvent) => {
            if (isPanning) {
                setIsPanning(false);

                try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                    /* pointer may not be captured */
                }

                return;
            }

            if (!contentRef.current) {
                return;
            }

            if (tool === 'draw' && activeStrokeRef.current) {
                const stroke = activeStrokeRef.current;

                if (stroke.length > 1) {
                    const el: StrategyElement = {
                        type: 'draw',
                        id: uid(),
                        strokes: [stroke],
                        color: drawColor,
                        width: drawWidth,
                    };
                    commit([...elementsRef.current, el]);
                }

                setActiveStroke(null);
                activeStrokeRef.current = null;

                try {
                    e.currentTarget.releasePointerCapture(e.pointerId);
                } catch {
                    /* pointer may not be captured */
                }

                return;
            }

            if (
                (draggingId || rotatingId || resizingId || editingPathPoint) &&
                hasDraggedRef.current
            ) {
                commit([...elementsRef.current]);
            }

            setDraggingId(null);
            setRotatingId(null);
            setResizingId(null);
            setEditingPathPoint(null);
            hasDraggedRef.current = false;

            try {
                e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
                /* pointer may not be captured */
            }
        },
        [
            tool,
            draggingId,
            rotatingId,
            resizingId,
            editingPathPoint,
            drawColor,
            drawWidth,
            isPanning,
        ],
    );

    function handleDoubleClick(e: React.MouseEvent) {
        if (readOnly || !contentRef.current) {
            return;
        }

        if (tool === 'icon' || tool === 'ability') {
            const pt = normalizePoint(contentRef.current, e.clientX, e.clientY);
            const clicked = elementAtPoint(pt);

            if (clicked?.type === 'callout') {
                setEditingCalloutId(clicked.id);
                setSelectedId(clicked.id);
            }
        }
    }

    const handleWheel = useCallback(
        (e: React.WheelEvent) => {
            e.preventDefault();

            if (!wrapperRef.current) {
                return;
            }

            const rect = wrapperRef.current.getBoundingClientRect();
            const mx = e.clientX - rect.left;
            const my = e.clientY - rect.top;

            const delta = e.deltaY > 0 ? 0.9 : 1.1;
            const newZoom = Math.max(0.5, Math.min(5, zoom * delta));
            const ratio = newZoom / zoom;

            const newPanX = (mx - rect.width / 2) * (1 - ratio) + pan.x * ratio;
            const newPanY =
                (my - rect.height / 2) * (1 - ratio) + pan.y * ratio;

            setZoom(newZoom);
            setPan({ x: newPanX, y: newPanY });
        },
        [zoom, pan],
    );

    function resetView() {
        setZoom(1);
        setPan({ x: 0, y: 0 });
    }

    function deleteSelected() {
        if (selectedId) {
            commit(elementsRef.current.filter((el) => el.id !== selectedId));
            setSelectedId(null);
        }
    }

    function clearAll() {
        commit([]);
        setSelectedId(null);
        setActiveStroke(null);
        activeStrokeRef.current = null;
        setEditingCalloutId(null);
    }

    const filteredChampions = championQuery
        ? championAssets.filter((c) =>
              c.name.toLowerCase().includes(championQuery.toLowerCase()),
          )
        : championAssets;

    const currentCalloutCount = elements.filter(
        (e) => e.type === 'callout',
    ).length;
    const filteredAbilities = abilityQuery
        ? auxiliaryAssets.filter((asset) =>
              asset.name.toLowerCase().includes(abilityQuery.toLowerCase()),
          )
        : auxiliaryAssets;
    const activeContextualCharacter = championAssets.find(
        (character) =>
            character.id ===
            (contextualCharacterId ?? placingChampionId ?? undefined),
    );
    const contextualAbilities = activeContextualCharacter
        ? auxiliaryAssets.filter(
              (asset) =>
                  asset.data?.agent_name === activeContextualCharacter.name,
          )
        : [];
    const quarterTurn = mapRotation === 90 || mapRotation === 270;

    return (
        <div className="flex h-full flex-col">
            {/* Main toolbar */}
            {!readOnly && (
                <div className="flex items-center gap-1 border-b border-white/[0.08] bg-[#15131b] px-3 py-2">
                    {(
                        [
                            {
                                id: 'icon',
                                icon: <Shield className="size-4" />,
                                label: characterLabel,
                            },
                            {
                                id: 'draw',
                                icon: <Pencil className="size-4" />,
                                label: 'Draw',
                            },
                            ...(auxiliaryAssets.length > 0 &&
                            !groupAuxiliaryByCharacter
                                ? [
                                      {
                                          id: 'ability' as const,
                                          icon: <Zap className="size-4" />,
                                          label: auxiliaryLabel,
                                      },
                                  ]
                                : []),
                            ...(showWards
                                ? [
                                      {
                                          id: 'ward' as const,
                                          icon: <MapPin className="size-4" />,
                                          label: 'Ward',
                                      },
                                  ]
                                : []),
                            {
                                id: 'callout',
                                icon: <MessageSquare className="size-4" />,
                                label: 'Callout',
                            },
                        ] as {
                            id: Tool;
                            icon: React.ReactNode;
                            label: string;
                        }[]
                    ).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setTool(t.id);
                                setActiveStroke(null);
                                activeStrokeRef.current = null;
                                setEditingCalloutId(null);
                            }}
                            className={cn(
                                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition',
                                tool === t.id ||
                                    (groupAuxiliaryByCharacter &&
                                        t.id === 'icon' &&
                                        tool === 'ability')
                                    ? 'bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                    : 'text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]',
                            )}
                        >
                            {t.icon}
                            {t.label}
                        </button>
                    ))}
                    <div className="mx-1.5 h-5 w-px bg-white/[0.1]" />
                    <button
                        type="button"
                        onClick={undo}
                        disabled={!canUndo}
                        className="rounded-lg p-1.5 text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7] disabled:opacity-30"
                        title="Undo (Ctrl+Z)"
                    >
                        <Undo2 className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={deleteSelected}
                        disabled={!selectedId}
                        className="rounded-lg p-1.5 text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7] disabled:opacity-30"
                        title="Delete selected (Del)"
                    >
                        <Eraser className="size-4" />
                    </button>
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <button
                                type="button"
                                disabled={elements.length === 0}
                                className="rounded-lg p-1.5 text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7] disabled:opacity-30"
                                title="Clear options"
                            >
                                <Trash2 className="size-4" />
                            </button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="min-w-[180px] border-white/[0.08] bg-[#1a1824] text-[#f4f1f7]"
                        >
                            <DropdownMenuItem
                                onClick={clearAll}
                                className="text-[13px] text-[#ef4444] focus:bg-white/[0.06] focus:text-[#ef4444]"
                            >
                                Clear everything
                            </DropdownMenuItem>
                            <DropdownMenuSeparator className="bg-white/[0.08]" />
                            {(
                                [
                                    {
                                        type: 'icon' as const,
                                        label: `${characterLabel}s`,
                                    },
                                    {
                                        type: 'draw' as const,
                                        label: 'Drawings',
                                    },
                                    ...(auxiliaryAssets.length > 0
                                        ? [
                                              {
                                                  type: 'ability' as const,
                                                  label: `${auxiliaryLabel} markers`,
                                              },
                                          ]
                                        : []),
                                    ...(showWards
                                        ? [
                                              {
                                                  type: 'ward' as const,
                                                  label: 'Wards',
                                              },
                                          ]
                                        : []),
                                    {
                                        type: 'callout' as const,
                                        label: 'Callouts',
                                    },
                                ] as const
                            ).map(({ type, label }) => {
                                const count = elements.filter(
                                    (el) => el.type === type,
                                ).length;

                                return (
                                    <DropdownMenuItem
                                        key={type}
                                        disabled={count === 0}
                                        onClick={() => clearByType(type)}
                                        className="text-[13px] text-[#a8a2b6] focus:bg-white/[0.06] focus:text-[#f4f1f7]"
                                    >
                                        Clear all {label}
                                        <span className="ml-auto text-[11px] text-[#6f6a80]">
                                            {count}
                                        </span>
                                    </DropdownMenuItem>
                                );
                            })}
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <div className="mx-1.5 h-5 w-px bg-white/[0.1]" />
                    <button
                        type="button"
                        onClick={resetView}
                        disabled={zoom === 1 && pan.x === 0 && pan.y === 0}
                        className="rounded-lg p-1.5 text-[11px] text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7] disabled:opacity-30"
                        title="Reset view"
                    >
                        {Math.round(zoom * 100)}%
                    </button>
                    <span className="ml-auto text-[11px] text-[#6f6a80]">
                        {elements.length} element
                        {elements.length !== 1 ? 's' : ''}
                    </span>
                </div>
            )}

            {/* Sub-toolbars */}
            {!readOnly &&
                (tool === 'icon' ||
                    (groupAuxiliaryByCharacter && tool === 'ability')) && (
                    <div
                        className="flex flex-col gap-2 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2"
                        onMouseLeave={() => setContextualCharacterId(null)}
                    >
                        <div className="flex items-center gap-3">
                            <span className="text-[11px] text-[#6f6a80]">
                                Team
                            </span>
                            {(['blue', 'red'] as const).map((t) => (
                                <button
                                    key={t}
                                    type="button"
                                    onClick={() => setPlacingTeam(t)}
                                    className={cn(
                                        'rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize transition',
                                        placingTeam === t
                                            ? 'text-white'
                                            : 'text-[#6f6a80] hover:text-[#a8a2b6]',
                                    )}
                                    style={
                                        placingTeam === t
                                            ? { background: teamColors[t] }
                                            : {}
                                    }
                                >
                                    {teamLabels[t]}
                                </button>
                            ))}
                            <div className="h-4 w-px bg-white/[0.1]" />
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-[#6f6a80]" />
                                <input
                                    type="text"
                                    value={championQuery}
                                    onChange={(e) =>
                                        setChampionQuery(e.target.value)
                                    }
                                    placeholder={`Find ${characterLabel.toLowerCase()}…`}
                                    className="h-7 rounded-lg border border-white/[0.08] bg-[#15131b] py-1 pr-2 pl-7 text-[12px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                />
                                {championQuery && (
                                    <button
                                        type="button"
                                        onClick={() => setChampionQuery('')}
                                        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-[#6f6a80] hover:text-[#a8a2b6]"
                                    >
                                        <X className="size-3" />
                                    </button>
                                )}
                            </div>
                            <span className="ml-auto text-[10px] text-[#6f6a80]">
                                Drag onto the map to add
                            </span>
                        </div>
                        <div className="flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto pr-1">
                            {filteredChampions.map((champ) => (
                                <button
                                    key={champ.id}
                                    type="button"
                                    onMouseEnter={() =>
                                        setContextualCharacterId(champ.id)
                                    }
                                    onFocus={() =>
                                        setContextualCharacterId(champ.id)
                                    }
                                    onClick={() => {
                                        setPlacingChampionId(champ.id);
                                        setTool('icon');
                                    }}
                                    className={cn(
                                        'shrink-0 rounded-lg border p-0.5 transition',
                                        placingChampionId === champ.id
                                            ? 'border-[#fb2c4d] bg-[rgba(251,44,77,0.15)]'
                                            : 'border-transparent hover:border-white/[0.12]',
                                    )}
                                    title={champ.name}
                                    draggable
                                    onDragStart={(event) => {
                                        event.dataTransfer.effectAllowed =
                                            'copy';
                                        event.dataTransfer.setData(
                                            'application/x-vod-strategy-asset',
                                            JSON.stringify({
                                                kind: 'agent',
                                                assetId: champ.id,
                                            }),
                                        );
                                    }}
                                >
                                    {champ.image_url ? (
                                        <img
                                            src={champ.image_url}
                                            alt={champ.name}
                                            className="size-7 rounded-md object-cover"
                                            draggable={false}
                                        />
                                    ) : (
                                        <div className="grid size-7 place-items-center rounded-md bg-[#221e2c] text-[8px] text-[#6f6a80]">
                                            {champ.name.slice(0, 2)}
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                        {groupAuxiliaryByCharacter &&
                            activeContextualCharacter && (
                                <div className="flex min-h-10 items-center gap-2 rounded-lg border border-white/[0.08] bg-[#15131b] px-2 py-1.5">
                                    <span className="shrink-0 text-[11px] font-medium text-[#a8a2b6]">
                                        {activeContextualCharacter.name}
                                    </span>
                                    <div className="h-5 w-px bg-white/[0.1]" />
                                    {contextualAbilities.length > 0 ? (
                                        contextualAbilities.map((ability) => (
                                            <button
                                                key={ability.id}
                                                type="button"
                                                onClick={() => {
                                                    setPlacingChampionId(
                                                        activeContextualCharacter.id,
                                                    );
                                                    setPlacingAbilityId(
                                                        ability.id,
                                                    );
                                                    setTool('ability');
                                                }}
                                                className={cn(
                                                    'flex shrink-0 items-center gap-1.5 rounded-md border px-1.5 py-1 text-[10px] transition',
                                                    tool === 'ability' &&
                                                        placingAbilityId ===
                                                            ability.id
                                                        ? 'border-[#fb2c4d] bg-[rgba(251,44,77,0.15)] text-white'
                                                        : 'border-transparent text-[#a8a2b6] hover:border-white/[0.12] hover:text-white',
                                                )}
                                                title={ability.name}
                                                draggable
                                                onDragStart={(event) => {
                                                    event.dataTransfer.effectAllowed =
                                                        'copy';
                                                    event.dataTransfer.setData(
                                                        'application/x-vod-strategy-asset',
                                                        JSON.stringify({
                                                            kind: 'ability',
                                                            assetId: ability.id,
                                                        }),
                                                    );
                                                }}
                                            >
                                                {ability.image_url ? (
                                                    <img
                                                        src={ability.image_url}
                                                        alt=""
                                                        className="size-6 rounded bg-[#221e2c] object-contain"
                                                        draggable={false}
                                                    />
                                                ) : (
                                                    <span className="grid size-6 place-items-center rounded bg-[#221e2c]">
                                                        <Zap className="size-3.5" />
                                                    </span>
                                                )}
                                                <span className="max-w-28 truncate">
                                                    {ability.name.includes(
                                                        ' — ',
                                                    )
                                                        ? ability.name.split(
                                                              ' — ',
                                                          )[1]
                                                        : ability.name}
                                                </span>
                                            </button>
                                        ))
                                    ) : (
                                        <span className="text-[10px] text-[#6f6a80]">
                                            No abilities available
                                        </span>
                                    )}
                                </div>
                            )}
                    </div>
                )}

            {!readOnly && tool === 'draw' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Color</span>
                    <div className="flex gap-1.5">
                        {drawColors.map((c) => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => setDrawColor(c)}
                                className={cn(
                                    'size-5 rounded-full border-2 transition',
                                    drawColor === c
                                        ? 'border-white'
                                        : 'border-transparent hover:border-white/50',
                                )}
                                style={{ background: c }}
                            />
                        ))}
                    </div>
                    <div className="h-4 w-px bg-white/[0.1]" />
                    <span className="text-[11px] text-[#6f6a80]">Width</span>
                    <div className="flex gap-1">
                        {drawWidths.map((w) => (
                            <button
                                key={w}
                                type="button"
                                onClick={() => setDrawWidth(w)}
                                className={cn(
                                    'grid size-6 place-items-center rounded-md transition',
                                    drawWidth === w
                                        ? 'bg-white/[0.12]'
                                        : 'hover:bg-white/[0.06]',
                                )}
                            >
                                <span
                                    className="rounded-full bg-white"
                                    style={{ width: w, height: w }}
                                />
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {!readOnly && !groupAuxiliaryByCharacter && tool === 'ability' && (
                <div className="flex flex-col gap-2 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#6f6a80]">
                            {auxiliaryLabel}
                        </span>
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-[#6f6a80]" />
                            <input
                                type="text"
                                value={abilityQuery}
                                onChange={(event) =>
                                    setAbilityQuery(event.target.value)
                                }
                                placeholder={`Find ${auxiliaryLabel.toLowerCase()}…`}
                                className="h-7 rounded-lg border border-white/[0.08] bg-[#15131b] py-1 pr-2 pl-7 text-[12px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80]"
                            />
                        </div>
                    </div>
                    <div className="flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto pr-1">
                        {filteredAbilities.map((ability) => (
                            <button
                                key={ability.id}
                                type="button"
                                onClick={() => setPlacingAbilityId(ability.id)}
                                className={cn(
                                    'shrink-0 rounded-lg border p-0.5 transition',
                                    placingAbilityId === ability.id
                                        ? 'border-[#fb2c4d] bg-[rgba(251,44,77,0.15)]'
                                        : 'border-transparent hover:border-white/[0.12]',
                                )}
                                title={ability.name}
                                draggable
                                onDragStart={(event) => {
                                    event.dataTransfer.effectAllowed = 'copy';
                                    event.dataTransfer.setData(
                                        'application/x-vod-strategy-asset',
                                        JSON.stringify({
                                            kind: 'ability',
                                            assetId: ability.id,
                                        }),
                                    );
                                }}
                            >
                                {ability.image_url ? (
                                    <img
                                        src={ability.image_url}
                                        alt={ability.name}
                                        className="size-7 rounded-md bg-[#221e2c] object-contain"
                                    />
                                ) : (
                                    <div className="grid size-7 place-items-center rounded-md bg-[#221e2c]">
                                        <Zap className="size-4 text-white/70" />
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {!readOnly && tool === 'ward' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Type</span>
                    {(['control', 'stealth', 'totem'] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setPlacingWardType(t)}
                            className={cn(
                                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition',
                                placingWardType === t
                                    ? 'text-white'
                                    : 'text-[#6f6a80] hover:text-[#a8a2b6]',
                            )}
                            style={
                                placingWardType === t
                                    ? { background: wardColors[t] }
                                    : {}
                            }
                        >
                            <span
                                className="size-2 rounded-full"
                                style={{ background: wardColors[t] }}
                            />
                            {t}
                        </button>
                    ))}
                </div>
            )}

            {!readOnly && tool === 'callout' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Next</span>
                    <span className="grid size-6 place-items-center rounded-full bg-[#fb2c4d] text-[11px] font-bold text-white">
                        {currentCalloutCount + 1}
                    </span>
                    <span className="text-[11px] text-[#6f6a80]">
                        Double-click callout to edit text
                    </span>
                </div>
            )}

            {/* Canvas */}
            <div className="relative flex-1 overflow-hidden bg-[#0a0810]">
                {/* Event layer */}
                <div
                    ref={wrapperRef}
                    className="absolute inset-0 z-10 touch-none select-none"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    onDoubleClick={handleDoubleClick}
                    onWheel={handleWheel}
                    onContextMenu={(e) => e.preventDefault()}
                    onDragOver={(event) => {
                        event.preventDefault();
                        event.dataTransfer.dropEffect = 'copy';
                    }}
                    onDrop={handleAssetDrop}
                />
                {/* Content layer */}
                <div className="absolute inset-0 flex items-center justify-center">
                    <div
                        className="flex items-center justify-center"
                        style={{
                            transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                            transformOrigin: 'center center',
                            width: '100%',
                            height: '100%',
                        }}
                    >
                        <div
                            ref={contentRef}
                            className="relative max-h-full max-w-full"
                            style={
                                imageAspect
                                    ? {
                                          aspectRatio: `${
                                              quarterTurn
                                                  ? 1 / imageAspect
                                                  : imageAspect
                                          }`,
                                      }
                                    : {}
                            }
                        >
                            <img
                                ref={imageRef}
                                src={mapImageUrl}
                                alt="Map"
                                className="h-full w-full object-contain select-none"
                                draggable={false}
                                onLoad={(e) => {
                                    const img = e.currentTarget;

                                    if (img.naturalWidth && img.naturalHeight) {
                                        setImageAspect(
                                            img.naturalWidth /
                                                img.naturalHeight,
                                        );
                                    }
                                }}
                                style={{
                                    transform: `rotate(${mapRotation}deg)`,
                                }}
                            />

                            {showMapCallouts &&
                                mapCallouts.map((callout) => {
                                    const position = rotatePoint(
                                        callout,
                                        mapRotation,
                                    );

                                    return (
                                        <span
                                            key={`${callout.name}:${callout.x}:${callout.y}`}
                                            className="pointer-events-none absolute z-[3] -translate-x-1/2 -translate-y-1/2 rounded bg-black/65 px-1 py-0.5 text-[7px] leading-none font-semibold whitespace-nowrap text-white/85 shadow-sm"
                                            style={{
                                                left: `${position.x * 100}%`,
                                                top: `${position.y * 100}%`,
                                            }}
                                        >
                                            {callout.name}
                                        </span>
                                    );
                                })}

                            {/* SVG overlay for draws */}
                            <svg
                                className="pointer-events-none absolute inset-0 h-full w-full"
                                viewBox="0 0 100 100"
                                preserveAspectRatio="none"
                            >
                                {elements.map((el) => {
                                    if (el.type === 'draw') {
                                        return el.strokes.map((stroke, si) => (
                                            <polyline
                                                key={`${el.id}-${si}`}
                                                points={stroke
                                                    .map(
                                                        (p) =>
                                                            `${p.x * 100},${p.y * 100}`,
                                                    )
                                                    .join(' ')}
                                                fill="none"
                                                stroke={el.color}
                                                strokeWidth={el.width * 0.5}
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                opacity={
                                                    selectedId === el.id
                                                        ? 1
                                                        : 0.9
                                                }
                                                style={{
                                                    filter:
                                                        selectedId === el.id
                                                            ? 'drop-shadow(0 0 5px #fb2c4d)'
                                                            : 'drop-shadow(0 1px 2px rgba(0,0,0,.5))',
                                                }}
                                            />
                                        ));
                                    }

                                    if (
                                        el.type === 'ability' &&
                                        el.shape === 'path-wall' &&
                                        el.pathPoints
                                    ) {
                                        const points = pathWallRenderPoints(el);
                                        const strokeWidth =
                                            (el.widthMeters ?? 1) *
                                            ((mapMetersToNormalized.x +
                                                mapMetersToNormalized.y) /
                                                2) *
                                            100;
                                        const path = el.infiniteLine
                                            ? `M ${points[0].x * 100} ${points[0].y * 100} L ${points[1].x * 100} ${points[1].y * 100}`
                                            : `M ${points[0].x * 100} ${points[0].y * 100} Q ${(el.x + el.pathPoints[1].x) * 100} ${(el.y + el.pathPoints[1].y) * 100} ${points.at(-1)!.x * 100} ${points.at(-1)!.y * 100}`;

                                        return (
                                            <g key={el.id}>
                                                <path
                                                    d={path}
                                                    fill="none"
                                                    stroke={
                                                        el.infiniteLine
                                                            ? '#8358ff'
                                                            : '#ff7a2f'
                                                    }
                                                    strokeWidth={strokeWidth}
                                                    strokeLinecap="round"
                                                    opacity={0.78}
                                                    style={{
                                                        filter:
                                                            selectedId === el.id
                                                                ? 'drop-shadow(0 0 4px white)'
                                                                : el.infiniteLine
                                                                  ? 'drop-shadow(0 0 4px #8358ff)'
                                                                  : 'drop-shadow(0 0 3px #ff7a2f)',
                                                    }}
                                                />
                                                <path
                                                    d={path}
                                                    fill="none"
                                                    stroke="rgba(255,255,255,0.55)"
                                                    strokeWidth={Math.max(
                                                        0.18,
                                                        strokeWidth * 0.12,
                                                    )}
                                                    strokeDasharray={
                                                        el.infiniteLine
                                                            ? '1.4 1.1'
                                                            : undefined
                                                    }
                                                />
                                            </g>
                                        );
                                    }

                                    return null;
                                })}

                                {/* Active draw stroke */}
                                {activeStroke && activeStroke.length > 0 && (
                                    <polyline
                                        points={activeStroke
                                            .map(
                                                (p) =>
                                                    `${p.x * 100},${p.y * 100}`,
                                            )
                                            .join(' ')}
                                        fill="none"
                                        stroke={drawColor}
                                        strokeWidth={drawWidth * 0.5}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        opacity={0.9}
                                    />
                                )}
                            </svg>

                            {/* HTML overlay for icons, wards, callouts */}
                            {elements.map((el) => {
                                if (el.type === 'icon') {
                                    const isSelected = selectedId === el.id;

                                    return (
                                        <div
                                            key={el.id}
                                            className={cn(
                                                'pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2',
                                                isSelected && 'z-10',
                                            )}
                                            style={{
                                                left: `${el.x * 100}%`,
                                                top: `${el.y * 100}%`,
                                                width: '10%',
                                            }}
                                        >
                                            <div
                                                className={cn(
                                                    'grid aspect-square place-items-center rounded-full border-2 transition-shadow',
                                                    isSelected
                                                        ? 'border-[#fb2c4d] shadow-[0_0_10px_rgba(251,44,77,0.6)]'
                                                        : 'border-white/20 shadow-lg',
                                                )}
                                                style={{
                                                    background:
                                                        el.team === 'blue'
                                                            ? 'rgba(59,130,246,0.3)'
                                                            : 'rgba(239,68,68,0.3)',
                                                }}
                                            >
                                                {el.imageUrl ? (
                                                    <img
                                                        src={el.imageUrl}
                                                        alt=""
                                                        className="size-[65%] rounded-full object-cover"
                                                        draggable={false}
                                                    />
                                                ) : (
                                                    <Shield className="size-[45%] text-white/80" />
                                                )}
                                            </div>
                                        </div>
                                    );
                                }

                                if (el.type === 'ward') {
                                    const isSelected = selectedId === el.id;

                                    return (
                                        <div
                                            key={el.id}
                                            className={cn(
                                                'pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2',
                                                isSelected && 'z-10',
                                            )}
                                            style={{
                                                left: `${el.x * 100}%`,
                                                top: `${el.y * 100}%`,
                                                width: '2.8%',
                                            }}
                                        >
                                            <div
                                                className={cn(
                                                    'grid aspect-square place-items-center rounded-full border transition-shadow',
                                                    isSelected
                                                        ? 'border-[#fb2c4d] shadow-[0_0_10px_rgba(251,44,77,0.6)]'
                                                        : 'border-white/25 shadow-md',
                                                )}
                                                style={{
                                                    background:
                                                        wardColors[el.wardType],
                                                }}
                                            >
                                                <MapPin className="size-[55%] text-white" />
                                            </div>
                                        </div>
                                    );
                                }

                                if (el.type === 'ability') {
                                    const isSelected = selectedId === el.id;

                                    if (
                                        el.shape === 'path-wall' &&
                                        el.pathPoints
                                    ) {
                                        const handles = absolutePathPoints(el);

                                        return (
                                            <div
                                                key={el.id}
                                                className="contents"
                                            >
                                                {isSelected &&
                                                    handles.map(
                                                        (handle, index) => (
                                                            <span
                                                                key={index}
                                                                className={cn(
                                                                    'pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 border-2 border-[#15131b] shadow-lg',
                                                                    index === 0
                                                                        ? 'size-3 rounded-full bg-white'
                                                                        : index ===
                                                                            handles.length -
                                                                                1
                                                                          ? 'size-4 rounded-sm bg-[#fb2c4d]'
                                                                          : 'size-3.5 rotate-45 rounded-sm bg-[#f4d35e]',
                                                                )}
                                                                style={{
                                                                    left: `${handle.x * 100}%`,
                                                                    top: `${handle.y * 100}%`,
                                                                }}
                                                            />
                                                        ),
                                                    )}
                                            </div>
                                        );
                                    }

                                    if (
                                        el.shape === 'area-circle' &&
                                        el.radiusMeters
                                    ) {
                                        const color =
                                            el.overlayColor ?? '#8da2b8';
                                        const background =
                                            el.areaVariant === 'hazard'
                                                ? `repeating-radial-gradient(ellipse at center, ${color}b8 0 9%, ${color}70 10% 18%, ${color}b8 19% 27%)`
                                                : el.areaVariant === 'control'
                                                  ? `radial-gradient(ellipse at center, ${color}55 0 32%, ${color}9c 68%, ${color}d0 100%)`
                                                  : `radial-gradient(ellipse at 38% 35%, ${color}99 0%, ${color}70 42%, ${color}b8 72%, ${color}e0 100%)`;

                                        return (
                                            <div
                                                key={el.id}
                                                className={cn(
                                                    'pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2 rounded-full border-2',
                                                    isSelected
                                                        ? 'border-white/95'
                                                        : 'border-white/45',
                                                )}
                                                style={{
                                                    left: `${el.x * 100}%`,
                                                    top: `${el.y * 100}%`,
                                                    width: `${el.radiusMeters * mapMetersToNormalized.x * 200}%`,
                                                    height: `${el.radiusMeters * mapMetersToNormalized.y * 200}%`,
                                                    background,
                                                    borderStyle:
                                                        el.areaVariant ===
                                                        'control'
                                                            ? 'dashed'
                                                            : 'solid',
                                                    boxShadow: isSelected
                                                        ? `0 0 12px ${color}, inset 0 0 12px rgba(255,255,255,0.18)`
                                                        : `0 0 7px ${color}80, inset 0 0 10px rgba(255,255,255,0.12)`,
                                                }}
                                            >
                                                {el.innerRadiusMeters && (
                                                    <span
                                                        className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-dashed border-white/80 bg-white/10"
                                                        style={{
                                                            width: `${(el.innerRadiusMeters / el.radiusMeters) * 100}%`,
                                                            height: `${(el.innerRadiusMeters / el.radiusMeters) * 100}%`,
                                                        }}
                                                    />
                                                )}
                                                <span className="absolute top-1/2 left-1/2 grid size-[25%] min-h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-full border border-white/75 bg-[#15131b] shadow-md">
                                                    {el.imageUrl && (
                                                        <img
                                                            src={el.imageUrl}
                                                            alt=""
                                                            className="size-full object-cover"
                                                            draggable={false}
                                                        />
                                                    )}
                                                </span>
                                                {isSelected && (
                                                    <span className="absolute top-full left-1/2 mt-1 -translate-x-1/2 rounded bg-black/80 px-1.5 py-0.5 text-[8px] leading-none font-semibold whitespace-nowrap text-white shadow">
                                                        {el.innerRadiusMeters
                                                            ? `${el.innerRadiusMeters}m / ${el.radiusMeters}m`
                                                            : `r ${el.radiusMeters}m`}
                                                    </span>
                                                )}
                                            </div>
                                        );
                                    }

                                    if (
                                        el.shape === 'directional-rectangle' &&
                                        el.widthMeters &&
                                        el.lengthMeters
                                    ) {
                                        const center = directionalAbilityCenter(
                                            el,
                                            mapMetersToNormalized,
                                        );
                                        const controlPoint =
                                            abilityControlPoint(
                                                el,
                                                mapMetersToNormalized,
                                            );
                                        const endpoint = abilityEndpoint(
                                            el,
                                            mapMetersToNormalized,
                                        );
                                        const startOffset =
                                            el.startOffsetMeters ?? 0;
                                        const heading =
                                            (((el.rotation ?? 0) - 90) *
                                                Math.PI) /
                                            180;
                                        const gapCenter = {
                                            x:
                                                el.x +
                                                Math.cos(heading) *
                                                    startOffset *
                                                    0.5 *
                                                    mapMetersToNormalized.x,
                                            y:
                                                el.y +
                                                Math.sin(heading) *
                                                    startOffset *
                                                    0.5 *
                                                    mapMetersToNormalized.y,
                                        };
                                        const segmentedBackground =
                                            el.segments && el.segments > 1
                                                ? `repeating-linear-gradient(to bottom, rgba(215,181,62,0.78) 0, rgba(215,181,62,0.78) calc(${100 / el.segments}% - 1px), rgba(255,255,255,0.5) calc(${100 / el.segments}% - 1px), rgba(255,255,255,0.5) ${100 / el.segments}%)`
                                                : undefined;
                                        const wallBackground =
                                            el.visualVariant ===
                                            'parallel-walls'
                                                ? 'linear-gradient(to right, rgba(41,194,255,0.9) 0 9%, transparent 9% 91%, rgba(41,194,255,0.9) 91% 100%)'
                                                : el.visualVariant === 'wall'
                                                  ? 'linear-gradient(to right, transparent 0 25%, rgba(65,215,160,0.9) 42% 58%, transparent 75% 100%)'
                                                  : undefined;

                                        return (
                                            <div
                                                key={el.id}
                                                className="contents"
                                            >
                                                {startOffset > 0 && (
                                                    <div
                                                        className="pointer-events-none absolute z-[1] w-0 border-l border-dashed border-white/55"
                                                        style={{
                                                            left: `${gapCenter.x * 100}%`,
                                                            top: `${gapCenter.y * 100}%`,
                                                            height: `${startOffset * mapMetersToNormalized.y * 100}%`,
                                                            transform: `translate(-50%, -50%) rotate(${el.rotation ?? 0}deg)`,
                                                            transformOrigin:
                                                                'center center',
                                                        }}
                                                    />
                                                )}
                                                <div
                                                    className={cn(
                                                        'pointer-events-none absolute z-[1] border shadow-[inset_0_0_0_1px_rgba(255,255,255,0.12)]',
                                                        !el.visualVariant &&
                                                            'bg-[#d7b53e]/55',
                                                        isSelected
                                                            ? 'border-white/80'
                                                            : 'border-[#f4d35e]/70',
                                                    )}
                                                    style={{
                                                        left: `${center.x * 100}%`,
                                                        top: `${center.y * 100}%`,
                                                        width: `${el.widthMeters * mapMetersToNormalized.x * 100}%`,
                                                        height: `${el.lengthMeters * mapMetersToNormalized.y * 100}%`,
                                                        backgroundImage:
                                                            segmentedBackground ??
                                                            wallBackground,
                                                        transform: `translate(-50%, -50%) rotate(${el.rotation ?? 0}deg)`,
                                                        transformOrigin:
                                                            'center center',
                                                    }}
                                                >
                                                    <span className="absolute top-1 left-1/2 h-0 w-0 -translate-x-1/2 border-x-[5px] border-b-[8px] border-x-transparent border-b-white/80" />
                                                    <span className="absolute top-1/2 left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rotate-45 border border-white/50 bg-[#fb2c4d]/80" />
                                                </div>
                                                {isSelected && (
                                                    <>
                                                        <span
                                                            className="pointer-events-none absolute z-20 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#15131b] bg-white shadow-lg"
                                                            style={{
                                                                left: `${controlPoint.x * 100}%`,
                                                                top: `${controlPoint.y * 100}%`,
                                                            }}
                                                        />
                                                        {el.adjustableLength && (
                                                            <span
                                                                className="pointer-events-none absolute z-20 grid size-4 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-sm border-2 border-white bg-[#fb2c4d] shadow-lg"
                                                                style={{
                                                                    left: `${endpoint.x * 100}%`,
                                                                    top: `${endpoint.y * 100}%`,
                                                                }}
                                                            >
                                                                <span className="h-2 w-px bg-white/90" />
                                                            </span>
                                                        )}
                                                    </>
                                                )}
                                            </div>
                                        );
                                    }

                                    if (
                                        el.shape === 'range-circle' &&
                                        el.diameterNormalized
                                    ) {
                                        return (
                                            <div
                                                key={el.id}
                                                className={cn(
                                                    'pointer-events-none absolute z-[1] -translate-x-1/2 -translate-y-1/2 rounded-full border bg-[#d7b53e]/30 shadow-[inset_0_0_18px_rgba(244,211,94,0.18)]',
                                                    isSelected
                                                        ? 'border-white/90'
                                                        : 'border-[#f4d35e]/75',
                                                )}
                                                style={{
                                                    left: `${el.x * 100}%`,
                                                    top: `${el.y * 100}%`,
                                                    width: `${el.diameterNormalized * 100}%`,
                                                    height: `${el.diameterNormalized * 100}%`,
                                                }}
                                            >
                                                <span className="absolute top-1/2 left-1/2 grid size-[18%] min-h-5 min-w-5 -translate-x-1/2 -translate-y-1/2 place-items-center overflow-hidden rounded-full border border-white/70 bg-[#15131b] shadow-md">
                                                    {el.imageUrl && (
                                                        <img
                                                            src={el.imageUrl}
                                                            alt=""
                                                            className="size-full object-cover"
                                                            draggable={false}
                                                        />
                                                    )}
                                                </span>
                                            </div>
                                        );
                                    }

                                    return (
                                        <div
                                            key={el.id}
                                            className={cn(
                                                'pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2',
                                                isSelected && 'z-10',
                                            )}
                                            style={{
                                                left: `${el.x * 100}%`,
                                                top: `${el.y * 100}%`,
                                                width: '5%',
                                            }}
                                        >
                                            <div
                                                className={cn(
                                                    'grid aspect-square place-items-center rounded-md border bg-[#15131b]/90 p-1 shadow-lg',
                                                    isSelected
                                                        ? 'border-[#fb2c4d] shadow-[0_0_10px_rgba(251,44,77,0.6)]'
                                                        : 'border-white/30',
                                                )}
                                            >
                                                {el.imageUrl ? (
                                                    <img
                                                        src={el.imageUrl}
                                                        alt=""
                                                        className="size-full object-contain"
                                                        draggable={false}
                                                    />
                                                ) : (
                                                    <Zap className="size-[65%] text-white/80" />
                                                )}
                                            </div>
                                        </div>
                                    );
                                }

                                if (el.type === 'callout') {
                                    const isSelected = selectedId === el.id;
                                    const isEditing =
                                        editingCalloutId === el.id;

                                    return (
                                        <div
                                            key={el.id}
                                            className={cn(
                                                'pointer-events-none absolute z-[2] -translate-x-1/2 -translate-y-1/2',
                                                isSelected && 'z-10',
                                            )}
                                            style={{
                                                left: `${el.x * 100}%`,
                                                top: `${el.y * 100}%`,
                                                width: '3.2%',
                                            }}
                                        >
                                            <div
                                                className={cn(
                                                    'grid aspect-square place-items-center rounded-full border-2 font-bold text-white transition-shadow',
                                                    isSelected
                                                        ? 'border-[#fb2c4d] shadow-[0_0_10px_rgba(251,44,77,0.6)]'
                                                        : 'border-white/30 shadow-md',
                                                )}
                                                style={{
                                                    background:
                                                        'rgba(251,44,77,0.85)',
                                                    fontSize:
                                                        'clamp(8px, 1.2vw, 14px)',
                                                }}
                                            >
                                                {isEditing ? (
                                                    <input
                                                        type="text"
                                                        autoFocus
                                                        defaultValue={el.text}
                                                        onBlur={(e) => {
                                                            const text =
                                                                e.target.value.trim() ||
                                                                el.text;
                                                            commit(
                                                                elementsRef.current.map(
                                                                    (p) =>
                                                                        p.id ===
                                                                        el.id
                                                                            ? {
                                                                                  ...p,
                                                                                  text,
                                                                              }
                                                                            : p,
                                                                ),
                                                            );
                                                            setEditingCalloutId(
                                                                null,
                                                            );
                                                        }}
                                                        onKeyDown={(e) => {
                                                            if (
                                                                e.key ===
                                                                'Enter'
                                                            ) {
                                                                e.currentTarget.blur();
                                                            }
                                                        }}
                                                        className="pointer-events-auto h-full w-full bg-transparent text-center font-bold text-[inherit] text-white outline-none"
                                                        style={{
                                                            fontSize:
                                                                'clamp(8px, 1.2vw, 14px)',
                                                        }}
                                                    />
                                                ) : (
                                                    el.text
                                                )}
                                            </div>
                                        </div>
                                    );
                                }

                                return null;
                            })}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
