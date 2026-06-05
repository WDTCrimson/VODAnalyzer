import { MapPin, MessageSquare, MousePointer2, Navigation, Pencil, Shield, Trash2, Eye } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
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
          type: 'route';
          id: string;
          points: Array<{ x: number; y: number }>;
          color: string;
          width: number;
      }
    | {
          type: 'ward';
          id: string;
          x: number;
          y: number;
          wardType: 'control' | 'stealth' | 'totem';
      }
    | {
          type: 'vision';
          id: string;
          x: number;
          y: number;
          angle: number;
          radius: number;
          team: 'blue' | 'red';
      }
    | {
          type: 'callout';
          id: string;
          x: number;
          y: number;
          text: string;
          color: string;
      };

type Tool = 'select' | 'icon' | 'route' | 'ward' | 'vision' | 'callout';

const teamColors = {
    blue: '#3b82f6',
    red: '#ef4444',
};

const wardColors = {
    control: '#a78bfa',
    stealth: '#2fd6a6',
    totem: '#fbbf24',
};

const routeColors = [
    '#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#06b6d4', '#ffffff',
];

function uid() {
    return Math.random().toString(36).slice(2, 9);
}

function normalizePoint(
    container: HTMLElement,
    clientX: number,
    clientY: number,
) {
    const rect = container.getBoundingClientRect();
    return {
        x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
        y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
}

type Props = {
    mapImageUrl: string;
    championAssets: GameAsset[];
    initialElements?: StrategyElement[];
    readOnly?: boolean;
    onChange?: (elements: StrategyElement[]) => void;
};

export default function StrategyCanvas({
    mapImageUrl,
    championAssets,
    initialElements = [],
    readOnly = false,
    onChange,
}: Props) {
    const containerRef = useRef<HTMLDivElement>(null);
    const [tool, setTool] = useState<Tool>('select');
    const [elements, setElements] = useState<StrategyElement[]>(initialElements);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [routePoints, setRoutePoints] = useState<Array<{ x: number; y: number }>>([]);
    const [visionStart, setVisionStart] = useState<{ x: number; y: number } | null>(null);
    const [placingTeam, setPlacingTeam] = useState<'blue' | 'red'>('blue');
    const [placingWardType, setPlacingWardType] = useState<'control' | 'stealth' | 'totem'>('control');
    const [placingChampionId, setPlacingChampionId] = useState<number | null>(null);
    const [routeColor, setRouteColor] = useState(routeColors[0]);
    const [calloutIndex, setCalloutIndex] = useState(1);

    useEffect(() => {
        onChange?.(elements);
    }, [elements, onChange]);

    const handlePointerDown = useCallback(
        (e: React.PointerEvent) => {
            if (readOnly || !containerRef.current) return;
            const container = containerRef.current;
            const pt = normalizePoint(container, e.clientX, e.clientY);

            if (tool === 'icon') {
                if (!placingChampionId) return;
                const champ = championAssets.find((c) => c.id === placingChampionId);
                if (!champ) return;
                const el: StrategyElement = {
                    type: 'icon',
                    id: uid(),
                    assetId: champ.id,
                    x: pt.x,
                    y: pt.y,
                    team: placingTeam,
                    imageUrl: champ.image_url ?? '',
                };
                setElements((prev) => [...prev, el]);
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
                setElements((prev) => [...prev, el]);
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
                setElements((prev) => [...prev, el]);
                setCalloutIndex((n) => n + 1);
                return;
            }

            if (tool === 'route') {
                setRoutePoints((prev) => [...prev, pt]);
                return;
            }

            if (tool === 'vision') {
                setVisionStart(pt);
                return;
            }

            if (tool === 'select') {
                // Check if clicking on an element
                const clicked = elements.find((el) => {
                    const dx = pt.x - el.x;
                    const dy = pt.y - el.y;
                    return Math.sqrt(dx * dx + dy * dy) < 0.04;
                });
                if (clicked) {
                    setSelectedId(clicked.id);
                    setDraggingId(clicked.id);
                } else {
                    setSelectedId(null);
                }
            }
        },
        [readOnly, tool, placingChampionId, placingTeam, placingWardType, calloutIndex, championAssets, elements],
    );

    const handlePointerMove = useCallback(
        (e: React.PointerEvent) => {
            if (!containerRef.current || !draggingId) return;
            const pt = normalizePoint(containerRef.current, e.clientX, e.clientY);
            setElements((prev) =>
                prev.map((el) =>
                    el.id === draggingId && el.type !== 'route' && el.type !== 'vision'
                        ? { ...el, x: pt.x, y: pt.y }
                        : el,
                ),
            );
        },
        [draggingId],
    );

    const handlePointerUp = useCallback(
        (e: React.PointerEvent) => {
            if (!containerRef.current) return;
            const pt = normalizePoint(containerRef.current, e.clientX, e.clientY);

            if (tool === 'vision' && visionStart) {
                const dx = pt.x - visionStart.x;
                const dy = pt.y - visionStart.y;
                const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
                const radius = Math.min(Math.sqrt(dx * dx + dy * dy), 0.3);
                if (radius > 0.02) {
                    const el: StrategyElement = {
                        type: 'vision',
                        id: uid(),
                        x: visionStart.x,
                        y: visionStart.y,
                        angle,
                        radius,
                        team: placingTeam,
                    };
                    setElements((prev) => [...prev, el]);
                }
                setVisionStart(null);
                return;
            }

            setDraggingId(null);
        },
        [tool, visionStart, placingTeam],
    );

    function finishRoute() {
        if (routePoints.length > 1) {
            const el: StrategyElement = {
                type: 'route',
                id: uid(),
                points: [...routePoints],
                color: routeColor,
                width: 3,
            };
            setElements((prev) => [...prev, el]);
        }
        setRoutePoints([]);
    }

    function deleteSelected() {
        if (selectedId) {
            setElements((prev) => prev.filter((el) => el.id !== selectedId));
            setSelectedId(null);
        }
    }

    function clearAll() {
        setElements([]);
        setSelectedId(null);
        setRoutePoints([]);
        setVisionStart(null);
    }

    const currentCalloutCount = elements.filter((e) => e.type === 'callout').length;

    return (
        <div className="flex h-full flex-col">
            {/* Tool bar */}
            {!readOnly && (
                <div className="flex items-center gap-1.5 border-b border-white/[0.08] bg-[#15131b] px-3 py-2">
                    {([
                        { id: 'select', icon: <MousePointer2 className="size-4" />, label: 'Select' },
                        { id: 'icon', icon: <Shield className="size-4" />, label: 'Champion' },
                        { id: 'route', icon: <Pencil className="size-4" />, label: 'Route' },
                        { id: 'ward', icon: <MapPin className="size-4" />, label: 'Ward' },
                        { id: 'vision', icon: <Eye className="size-4" />, label: 'Vision' },
                        { id: 'callout', icon: <MessageSquare className="size-4" />, label: 'Callout' },
                    ] as { id: Tool; icon: React.ReactNode; label: string }[]).map((t) => (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                                setTool(t.id);
                                setRoutePoints([]);
                                setVisionStart(null);
                            }}
                            className={cn(
                                'flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[12px] font-medium transition',
                                tool === t.id
                                    ? 'bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                    : 'text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]',
                            )}
                        >
                            {t.icon}
                            {t.label}
                        </button>
                    ))}
                    <div className="mx-1 h-5 w-px bg-white/[0.1]" />
                    <button
                        type="button"
                        onClick={deleteSelected}
                        disabled={!selectedId}
                        className="rounded-lg p-1.5 text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7] disabled:opacity-30"
                    >
                        <Trash2 className="size-4" />
                    </button>
                    <button
                        type="button"
                        onClick={clearAll}
                        className="rounded-lg p-1.5 text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                    >
                        <Navigation className="size-4" />
                    </button>
                </div>
            )}

            {/* Sub-toolbar for tool options */}
            {!readOnly && tool === 'icon' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <div className="flex items-center gap-1.5">
                        <span className="text-[11px] text-[#6f6a80]">Team</span>
                        {(['blue', 'red'] as const).map((t) => (
                            <button
                                key={t}
                                type="button"
                                onClick={() => setPlacingTeam(t)}
                                className={cn(
                                    'rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize',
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
                                {t}
                            </button>
                        ))}
                    </div>
                    <div className="h-4 w-px bg-white/[0.1]" />
                    <div className="flex max-w-[360px] gap-1 overflow-x-auto">
                        {championAssets.slice(0, 40).map((champ) => (
                            <button
                                key={champ.id}
                                type="button"
                                onClick={() => setPlacingChampionId(champ.id)}
                                className={cn(
                                    'shrink-0 rounded-lg border p-0.5 transition',
                                    placingChampionId === champ.id
                                        ? 'border-[#fb2c4d] bg-[rgba(251,44,77,0.15)]'
                                        : 'border-transparent hover:border-white/[0.12]',
                                )}
                            >
                                {champ.image_url ? (
                                    <img
                                        src={champ.image_url}
                                        alt={champ.name}
                                        className="size-7 rounded-md object-cover"
                                    />
                                ) : (
                                    <div className="grid size-7 place-items-center rounded-md bg-[#221e2c] text-[8px] text-[#6f6a80]">
                                        {champ.name.slice(0, 2)}
                                    </div>
                                )}
                            </button>
                        ))}
                    </div>
                </div>
            )}

            {!readOnly && tool === 'route' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Color</span>
                    <div className="flex gap-1.5">
                        {routeColors.map((c) => (
                            <button
                                key={c}
                                type="button"
                                onClick={() => setRouteColor(c)}
                                className={cn(
                                    'size-5 rounded-full border-2',
                                    routeColor === c
                                        ? 'border-white'
                                        : 'border-transparent',
                                )}
                                style={{ background: c }}
                            />
                        ))}
                    </div>
                    <div className="h-4 w-px bg-white/[0.1]" />
                    <button
                        type="button"
                        onClick={finishRoute}
                        disabled={routePoints.length < 2}
                        className="rounded-lg bg-white/[0.06] px-2.5 py-1 text-[11px] font-medium text-[#f4f1f7] hover:bg-white/[0.1] disabled:opacity-30"
                    >
                        Finish route ({routePoints.length})
                    </button>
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
                                'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium capitalize',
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

            {!readOnly && tool === 'vision' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Team</span>
                    {(['blue', 'red'] as const).map((t) => (
                        <button
                            key={t}
                            type="button"
                            onClick={() => setPlacingTeam(t)}
                            className={cn(
                                'rounded-full px-2 py-0.5 text-[11px] font-semibold capitalize',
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
                            {t}
                        </button>
                    ))}
                </div>
            )}

            {!readOnly && tool === 'callout' && (
                <div className="flex items-center gap-3 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <span className="text-[11px] text-[#6f6a80]">Next number</span>
                    <span className="grid size-6 place-items-center rounded-full bg-[#fb2c4d] text-[11px] font-bold text-white">
                        {currentCalloutCount + 1}
                    </span>
                </div>
            )}

            {/* Canvas */}
            <div className="relative flex-1 overflow-hidden bg-[#0a0810]">
                <div
                    ref={containerRef}
                    className="absolute inset-0"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                >
                    <img
                        src={mapImageUrl}
                        alt="Map"
                        className="h-full w-full object-contain"
                        draggable={false}
                    />

                    {/* SVG overlay for routes and vision cones */}
                    <svg className="pointer-events-none absolute inset-0 h-full w-full">
                        {elements.map((el) => {
                            if (el.type === 'route') {
                                return (
                                    <polyline
                                        key={el.id}
                                        points={el.points
                                            .map((p) => `${p.x * 100},${p.y * 100}`)
                                            .join(' ')}
                                        fill="none"
                                        stroke={el.color}
                                        strokeWidth={el.width * 0.3}
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        opacity={selectedId === el.id ? 1 : 0.85}
                                        style={{
                                            filter:
                                                selectedId === el.id
                                                    ? 'drop-shadow(0 0 4px #fb2c4d)'
                                                    : 'none',
                                        }}
                                    />
                                );
                            }
                            if (el.type === 'vision') {
                                const startAngle = ((el.angle - 45) * Math.PI) / 180;
                                const endAngle = ((el.angle + 45) * Math.PI) / 180;
                                const r = el.radius * 100;
                                const cx = el.x * 100;
                                const cy = el.y * 100;
                                const x1 = cx + r * Math.cos(startAngle);
                                const y1 = cy + r * Math.sin(startAngle);
                                const x2 = cx + r * Math.cos(endAngle);
                                const y2 = cy + r * Math.sin(endAngle);
                                const largeArc = 0;
                                const color = teamColors[el.team];
                                return (
                                    <path
                                        key={el.id}
                                        d={`M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${largeArc} 1 ${x2} ${y2} Z`}
                                        fill={color}
                                        fillOpacity={0.2}
                                        stroke={color}
                                        strokeWidth={0.5}
                                        opacity={selectedId === el.id ? 1 : 0.7}
                                    />
                                );
                            }
                            return null;
                        })}

                        {/* Draft route */}
                        {routePoints.length > 0 && (
                            <polyline
                                points={routePoints
                                    .map((p) => `${p.x * 100},${p.y * 100}`)
                                    .join(' ')}
                                fill="none"
                                stroke={routeColor}
                                strokeWidth={1}
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeDasharray="4 2"
                                opacity={0.7}
                            />
                        )}

                        {/* Draft vision */}
                        {visionStart && (
                            <circle
                                cx={visionStart.x * 100}
                                cy={visionStart.y * 100}
                                r={2}
                                fill={teamColors[placingTeam]}
                                opacity={0.5}
                            />
                        )}
                    </svg>

                    {/* HTML overlay for icons, wards, callouts */}
                    {elements.map((el) => {
                        if (el.type === 'icon') {
                            return (
                                <div
                                    key={el.id}
                                    className={cn(
                                        'absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2',
                                        selectedId === el.id
                                            ? 'border-[#fb2c4d] shadow-[0_0_8px_rgba(251,44,77,0.5)]'
                                            : 'border-transparent',
                                    )}
                                    style={{
                                        left: `${el.x * 100}%`,
                                        top: `${el.y * 100}%`,
                                        width: '4.5%',
                                        aspectRatio: '1',
                                        background:
                                            el.team === 'blue'
                                                ? 'rgba(59,130,246,0.25)'
                                                : 'rgba(239,68,68,0.25)',
                                    }}
                                >
                                    {el.imageUrl ? (
                                        <img
                                            src={el.imageUrl}
                                            alt=""
                                            className="size-[70%] rounded-full object-cover"
                                        />
                                    ) : (
                                        <Shield className="size-[50%] text-white/70" />
                                    )}
                                </div>
                            );
                        }
                        if (el.type === 'ward') {
                            return (
                                <div
                                    key={el.id}
                                    className={cn(
                                        'absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border',
                                        selectedId === el.id
                                            ? 'border-[#fb2c4d]'
                                            : 'border-white/20',
                                    )}
                                    style={{
                                        left: `${el.x * 100}%`,
                                        top: `${el.y * 100}%`,
                                        width: '2.5%',
                                        aspectRatio: '1',
                                        background: wardColors[el.wardType],
                                    }}
                                >
                                    <MapPin className="size-[60%] text-white" />
                                </div>
                            );
                        }
                        if (el.type === 'callout') {
                            return (
                                <div
                                    key={el.id}
                                    className={cn(
                                        'absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 font-bold text-white',
                                        selectedId === el.id
                                            ? 'border-[#fb2c4d] shadow-[0_0_8px_rgba(251,44,77,0.5)]'
                                            : 'border-white/30',
                                    )}
                                    style={{
                                        left: `${el.x * 100}%`,
                                        top: `${el.y * 100}%`,
                                        width: '3%',
                                        aspectRatio: '1',
                                        background: 'rgba(251,44,77,0.8)',
                                        fontSize: 'clamp(8px, 1.2vw, 14px)',
                                    }}
                                >
                                    {el.text}
                                </div>
                            );
                        }
                        return null;
                    })}
                </div>
            </div>
        </div>
    );
}
