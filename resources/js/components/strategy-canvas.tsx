import {
    Eraser,
    MapPin,
    MessageSquare,
    MousePointer2,
    Pencil,
    Search,
    Shield,
    Trash2,
    Undo2,
    X,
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

type Tool = 'select' | 'icon' | 'draw' | 'ward' | 'callout';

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
    const wrapperRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const imageRef = useRef<HTMLImageElement>(null);
    const [imageAspect, setImageAspect] = useState<number | null>(null);
    const [zoom, setZoom] = useState(1);
    const [pan, setPan] = useState({ x: 0, y: 0 });
    const [isPanning, setIsPanning] = useState(false);
    const panStartRef = useRef({ x: 0, y: 0 });
    const panOriginRef = useRef({ x: 0, y: 0 });
    const [tool, setTool] = useState<Tool>('select');
    const [elements, setElements] = useState<StrategyElement[]>(initialElements);
    const [selectedId, setSelectedId] = useState<string | null>(null);
    const [draggingId, setDraggingId] = useState<string | null>(null);
    const [activeStroke, setActiveStroke] = useState<
        Array<{ x: number; y: number }> | null
    >(null);
    const [placingTeam, setPlacingTeam] = useState<'blue' | 'red'>('blue');
    const [placingWardType, setPlacingWardType] = useState<
        'control' | 'stealth' | 'totem'
    >('control');
    const [placingChampionId, setPlacingChampionId] = useState<number | null>(
        null,
    );
    const [drawColor, setDrawColor] = useState(drawColors[0]);
    const [drawWidth, setDrawWidth] = useState(4);
    const [calloutIndex, setCalloutIndex] = useState(1);
    const [editingCalloutId, setEditingCalloutId] = useState<string | null>(
        null,
    );
    const [championQuery, setChampionQuery] = useState('');

    // History for undo
    const historyRef = useRef<StrategyElement[][]>([initialElements]);
    const historyIndexRef = useRef(0);
    const [historyTick, setHistoryTick] = useState(0);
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
        setHistoryTick((t) => t + 1);
        elementsRef.current = next;
        setElements(next);
    }

    function undo() {
        if (historyIndexRef.current > 0) {
            historyIndexRef.current -= 1;
            const previous = [...historyRef.current[historyIndexRef.current]];

            elementsRef.current = previous;
            setElements(previous);
            setHistoryTick((t) => t + 1);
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

    const _historyTick = historyTick;

    useEffect(() => {
        onChange?.(elements);
    }, [elements, onChange]);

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

                setTool('select');
            }

            if (
                !isEditingText &&
                (e.key === 'Delete' || e.key === 'Backspace') &&
                selectedId
            ) {
                e.preventDefault();
                commit(elementsRef.current.filter((el) => el.id !== selectedId));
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

    const handlePointerDown = useCallback(
        (e: React.PointerEvent) => {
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

            if (tool === 'icon') {
                if (!placingChampionId) {
return;
}

                const champ = championAssets.find(
                    (c) => c.id === placingChampionId,
                );

                if (!champ) {
return;
}

                const el: StrategyElement = {
                    type: 'icon',
                    id: uid(),
                    assetId: champ.id,
                    x: pt.x,
                    y: pt.y,
                    team: placingTeam,
                    imageUrl: champ.image_url ?? '',
                };
                commit([...elementsRef.current, el]);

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

            if (tool === 'select') {
                const clicked = elements.find((el) => {
                    if (!('x' in el)) {
return false;
}

                    const dx = pt.x - el.x;
                    const dy = pt.y - el.y;

                    return Math.sqrt(dx * dx + dy * dy) < 0.075;
                });

                if (clicked) {
                    setSelectedId(clicked.id);
                    setDraggingId(clicked.id);
                    hasDraggedRef.current = false;
                    e.currentTarget.setPointerCapture(e.pointerId);
                } else {
                    setSelectedId(null);
                }
            }
        },
        [
            readOnly,
            editingCalloutId,
            tool,
            placingChampionId,
            placingTeam,
            placingWardType,
            calloutIndex,
            championAssets,
            elements,
            pan,
        ],
    );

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

            if (!draggingId) {
                return;
            }

            const pt = normalizePoint(
                contentRef.current,
                e.clientX,
                e.clientY,
            );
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
        [tool, draggingId, isPanning],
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

            if (draggingId && hasDraggedRef.current) {
                commit([...elementsRef.current]);
            }

            setDraggingId(null);
            hasDraggedRef.current = false;

            try {
                e.currentTarget.releasePointerCapture(e.pointerId);
            } catch {
                /* pointer may not be captured */
            }
        },
        [tool, draggingId, drawColor, drawWidth, isPanning],
    );

    const handleDoubleClick = useCallback(
        (e: React.MouseEvent) => {
            if (readOnly || !contentRef.current) {
return;
}

            if (tool === 'select') {
                const pt = normalizePoint(
                    contentRef.current,
                    e.clientX,
                    e.clientY,
                );
                const clicked = elements.find((el) => {
                    if (!('x' in el)) {
return false;
}

                    const dx = pt.x - el.x;
                    const dy = pt.y - el.y;

                    return Math.sqrt(dx * dx + dy * dy) < 0.075;
                });

                if (clicked?.type === 'callout') {
                    setEditingCalloutId(clicked.id);
                    setSelectedId(clicked.id);
                }
            }
        },
        [readOnly, tool, elements],
    );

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
            const newPanY = (my - rect.height / 2) * (1 - ratio) + pan.y * ratio;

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

    return (
        <div className="flex h-full flex-col">
            {/* Main toolbar */}
            {!readOnly && (
                <div className="flex items-center gap-1 border-b border-white/[0.08] bg-[#15131b] px-3 py-2">
                    {(
                        [
                            {
                                id: 'select',
                                icon: <MousePointer2 className="size-4" />,
                                label: 'Select',
                            },
                            {
                                id: 'icon',
                                icon: <Shield className="size-4" />,
                                label: 'Champion',
                            },
                            {
                                id: 'draw',
                                icon: <Pencil className="size-4" />,
                                label: 'Draw',
                            },
                            {
                                id: 'ward',
                                icon: <MapPin className="size-4" />,
                                label: 'Ward',
                            },
                            {
                                id: 'callout',
                                icon: <MessageSquare className="size-4" />,
                                label: 'Callout',
                            },
                        ] as { id: Tool; icon: React.ReactNode; label: string }[]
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
                                tool === t.id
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
                        disabled={historyIndexRef.current === 0 || _historyTick < 0}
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
                                        label: 'Champions',
                                    },
                                    {
                                        type: 'draw' as const,
                                        label: 'Drawings',
                                    },
                                    {
                                        type: 'ward' as const,
                                        label: 'Wards',
                                    },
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
            {!readOnly && tool === 'icon' && (
                <div className="flex flex-col gap-2 border-b border-white/[0.06] bg-[#0c0b0f] px-3 py-2">
                    <div className="flex items-center gap-3">
                        <span className="text-[11px] text-[#6f6a80]">Team</span>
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
                                {t}
                            </button>
                        ))}
                        <div className="h-4 w-px bg-white/[0.1]" />
                        <div className="relative">
                            <Search className="pointer-events-none absolute top-1/2 left-2 size-3 -translate-y-1/2 text-[#6f6a80]" />
                            <input
                                type="text"
                                value={championQuery}
                                onChange={(e) => setChampionQuery(e.target.value)}
                                placeholder="Find champion…"
                                className="h-7 rounded-lg border border-white/[0.08] bg-[#15131b] py-1 pl-7 pr-2 text-[12px] text-[#f4f1f7] placeholder:text-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.32)]"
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
                    </div>
                    <div className="flex max-h-[180px] flex-wrap gap-1.5 overflow-y-auto pr-1">
                        {filteredChampions.map((champ) => (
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
                                title={champ.name}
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
                    className="absolute inset-0 z-10 select-none touch-none"
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerLeave={handlePointerUp}
                    onDoubleClick={handleDoubleClick}
                    onWheel={handleWheel}
                    onContextMenu={(e) => e.preventDefault()}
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
                                    ? { aspectRatio: `${imageAspect}` }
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
                            />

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
                                                selectedId === el.id ? 1 : 0.9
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

                                return null;
                            })}

                            {/* Active draw stroke */}
                            {activeStroke && activeStroke.length > 0 && (
                                <polyline
                                    points={activeStroke
                                        .map(
                                            (p) => `${p.x * 100},${p.y * 100}`,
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
                                            'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2',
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
                                            'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2',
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
                                                background: wardColors[el.wardType],
                                            }}
                                        >
                                            <MapPin className="size-[55%] text-white" />
                                        </div>
                                    </div>
                                );
                            }

                            if (el.type === 'callout') {
                                const isSelected = selectedId === el.id;
                                const isEditing = editingCalloutId === el.id;

                                return (
                                    <div
                                        key={el.id}
                                        className={cn(
                                            'pointer-events-none absolute -translate-x-1/2 -translate-y-1/2',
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
                                                background: 'rgba(251,44,77,0.85)',
                                                fontSize: 'clamp(8px, 1.2vw, 14px)',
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
                                                        setEditingCalloutId(null);
                                                    }}
                                                    onKeyDown={(e) => {
                                                        if (e.key === 'Enter') {
                                                            e.currentTarget.blur();
                                                        }
                                                    }}
                                                    className="pointer-events-auto h-full w-full bg-transparent text-center text-[inherit] font-bold text-white outline-none"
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
