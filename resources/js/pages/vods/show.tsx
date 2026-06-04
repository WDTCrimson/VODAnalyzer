import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowUpRight,
    Eraser,
    Map,
    Maximize2,
    MousePointer2,
    Pause,
    Pencil,
    Play,
    Plus,
    Save,
    SkipBack,
    SkipForward,
    Timer,
    Trash2,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, PointerEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import type {
    AnnotationPayload,
    GameAsset,
    TimestampItem,
    VodDetail,
} from '@/types';

type Props = {
    vod: VodDetail;
    timestamps: TimestampItem[];
    loLAssets: {
        champions: GameAsset[];
        summonerSpells: GameAsset[];
        maps: GameAsset[];
    };
};

type Tool = 'select' | 'draw' | 'arrow' | 'laser';

type LaserStroke = {
    id: number;
    points: Stroke;
    releasedAt: number | null;
    width: number;
    fadeDurationMs: number;
};

type Stroke = Array<{ x: number; y: number }>;

type YouTubePlayer = {
    playVideo: () => void;
    pauseVideo: () => void;
    seekTo: (seconds: number, allowSeekAhead: boolean) => void;
    getCurrentTime: () => number;
    getDuration: () => number;
    setPlaybackRate: (rate: number) => void;
    getPlayerState: () => number;
    destroy: () => void;
};

type YouTubePlayerConstructor = new (
    element: HTMLElement,
    options: {
        videoId: string;
        playerVars: Record<string, number | string>;
        events: {
            onReady: () => void;
            onStateChange: (event: { data: number }) => void;
        };
    },
) => YouTubePlayer;

declare global {
    interface Window {
        YT?: {
            Player: YouTubePlayerConstructor;
            PlayerState: {
                PLAYING: number;
                PAUSED: number;
                ENDED: number;
            };
        };
        onYouTubeIframeAPIReady?: () => void;
    }
}

const colors = [
    '#ef4444',
    '#f59e0b',
    '#22c55e',
    '#06b6d4',
    '#2563eb',
    '#a855f7',
    '#f8fafc',
];

const lineWidths = [2, 4, 6, 8];

const laserFadeDurations = {
    short: 700,
    medium: 1400,
    long: 2400,
};

type LaserFadePreset = keyof typeof laserFadeDurations;

function loadYouTubeApi() {
    if (window.YT?.Player) {
        return Promise.resolve();
    }

    return new Promise<void>((resolve) => {
        const existingScript = document.querySelector(
            'script[src="https://www.youtube.com/iframe_api"]',
        );
        const previousReady = window.onYouTubeIframeAPIReady;

        window.onYouTubeIframeAPIReady = () => {
            previousReady?.();
            resolve();
        };

        if (!existingScript) {
            const script = document.createElement('script');
            script.src = 'https://www.youtube.com/iframe_api';
            document.head.appendChild(script);
        }
    });
}

export default function VodShow({ vod, timestamps, loLAssets }: Props) {
    const videoRef = useRef<HTMLVideoElement | null>(null);
    const reviewSurfaceRef = useRef<HTMLDivElement | null>(null);
    const youtubeMountRef = useRef<HTMLDivElement | null>(null);
    const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(vod.duration_seconds ?? 0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [showMapOverlay, setShowMapOverlay] = useState(false);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [selectedTimestampId, setSelectedTimestampId] = useState<
        number | null
    >(timestamps[0]?.id ?? null);
    const [tool, setTool] = useState<Tool>('select');
    const [drawColor, setDrawColor] = useState(colors[0]);
    const [lineWidth, setLineWidth] = useState(4);
    const [laserFadePreset, setLaserFadePreset] =
        useState<LaserFadePreset>('medium');
    const [draftStrokes, setDraftStrokes] = useState<Stroke[]>([]);
    const [draftArrowStrokes, setDraftArrowStrokes] = useState<Stroke[]>([]);
    const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
    const [activeArrowStroke, setActiveArrowStroke] = useState<Stroke | null>(
        null,
    );
    const [laserStrokes, setLaserStrokes] = useState<LaserStroke[]>([]);
    const selectedTimestamp =
        timestamps.find((timestamp) => timestamp.id === selectedTimestampId) ??
        null;
    const hasVisualReviewSurface = Boolean(
        vod.status === 'ready' && (vod.media_url || vod.embed_url),
    );
    const hasFrameAccurateMedia = Boolean(
        vod.media_url && vod.status === 'ready',
    );

    const timestampForm = useForm({
        label: '',
        notes: '',
        time_seconds: 0,
        tags: '',
        color: '#2563eb',
    });

    const drawPayload = useCallback(
        (
            context: CanvasRenderingContext2D,
            canvas: HTMLCanvasElement,
            payload: AnnotationPayload,
            fallbackColor: string,
        ) => {
            context.strokeStyle = payload.color ?? fallbackColor;
            context.fillStyle = payload.color ?? fallbackColor;
            context.lineWidth = payload.width ?? 3;
            context.lineCap = 'round';
            context.lineJoin = 'round';

            payload.strokes?.forEach((stroke) => {
                if (stroke.length < 2) {
                    return;
                }

                context.beginPath();
                context.moveTo(
                    stroke[0].x * canvas.width,
                    stroke[0].y * canvas.height,
                );
                stroke
                    .slice(1)
                    .forEach((point) =>
                        context.lineTo(
                            point.x * canvas.width,
                            point.y * canvas.height,
                        ),
                    );
                context.stroke();
            });

            payload.arrowStrokes?.forEach((stroke) => {
                if (stroke.length < 2) {
                    return;
                }

                context.beginPath();
                context.moveTo(
                    stroke[0].x * canvas.width,
                    stroke[0].y * canvas.height,
                );

                for (let index = 1; index < stroke.length - 1; index += 1) {
                    const current = stroke[index];
                    const next = stroke[index + 1];
                    const controlX = current.x * canvas.width;
                    const controlY = current.y * canvas.height;
                    const midX = ((current.x + next.x) / 2) * canvas.width;
                    const midY = ((current.y + next.y) / 2) * canvas.height;

                    context.quadraticCurveTo(controlX, controlY, midX, midY);
                }

                const end = stroke[stroke.length - 1];
                const endX = end.x * canvas.width;
                const endY = end.y * canvas.height;

                // The arrow head always points in the overall direction from
                // the start of the stroke to the end. Using the local tangent
                // (last few points) is fragile because trackpad lift-off or
                // end-of-stroke wiggles can send the head facing backward.
                const start = stroke[0];
                const startX = start.x * canvas.width;
                const startY = start.y * canvas.height;
                const angle = Math.atan2(
                    endY - startY,
                    endX - startX,
                );
                const headLength = Math.max(
                    12,
                    Math.min(32, (payload.width ?? 3) * 4),
                );

                context.lineTo(endX, endY);
                context.stroke();

                // Filled arrow head — visually centered and sharp
                context.beginPath();
                context.moveTo(endX, endY);
                context.lineTo(
                    endX - headLength * Math.cos(angle - Math.PI / 6),
                    endY - headLength * Math.sin(angle - Math.PI / 6),
                );
                context.lineTo(
                    endX - headLength * Math.cos(angle + Math.PI / 6),
                    endY - headLength * Math.sin(angle + Math.PI / 6),
                );
                context.closePath();
                context.fill();
            });

            payload.arrows?.forEach((arrow) => {
                const startX = arrow.start.x * canvas.width;
                const startY = arrow.start.y * canvas.height;
                const endX = arrow.end.x * canvas.width;
                const endY = arrow.end.y * canvas.height;
                const angle = Math.atan2(endY - startY, endX - startX);
                const headLength = Math.max(
                    12,
                    Math.min(32, (payload.width ?? 3) * 4),
                );

                context.beginPath();
                context.moveTo(startX, startY);
                context.lineTo(endX, endY);
                context.stroke();

                // Filled arrow head
                context.beginPath();
                context.moveTo(endX, endY);
                context.lineTo(
                    endX - headLength * Math.cos(angle - Math.PI / 6),
                    endY - headLength * Math.sin(angle - Math.PI / 6),
                );
                context.lineTo(
                    endX - headLength * Math.cos(angle + Math.PI / 6),
                    endY - headLength * Math.sin(angle + Math.PI / 6),
                );
                context.closePath();
                context.fill();
            });
        },
        [],
    );

    const drawStroke = useCallback(
        (
            context: CanvasRenderingContext2D,
            canvas: HTMLCanvasElement,
            stroke: Stroke,
        ) => {
            if (stroke.length < 2) {
                return;
            }

            context.beginPath();
            context.moveTo(
                stroke[0].x * canvas.width,
                stroke[0].y * canvas.height,
            );

            for (let index = 1; index < stroke.length - 1; index += 1) {
                const current = stroke[index];
                const next = stroke[index + 1];
                const controlX = current.x * canvas.width;
                const controlY = current.y * canvas.height;
                const midX = ((current.x + next.x) / 2) * canvas.width;
                const midY = ((current.y + next.y) / 2) * canvas.height;

                context.quadraticCurveTo(controlX, controlY, midX, midY);
            }

            const last = stroke[stroke.length - 1];
            context.lineTo(last.x * canvas.width, last.y * canvas.height);
            context.stroke();
        },
        [],
    );

    const drawLaserStroke = useCallback(
        (
            context: CanvasRenderingContext2D,
            canvas: HTMLCanvasElement,
            stroke: Stroke,
            opacity: number,
            width: number,
        ) => {
            context.save();
            context.globalAlpha = opacity;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.strokeStyle = '#ef4444';
            context.lineWidth = width;
            drawStroke(context, canvas, stroke);

            context.restore();
        },
        [drawStroke],
    );

    const redrawCanvas = useCallback(() => {
        const canvas = canvasRef.current;
        const parent = canvas?.parentElement;

        if (!canvas || !parent) {
            return;
        }

        const rect = parent.getBoundingClientRect();
        canvas.width = Math.max(1, Math.floor(rect.width));
        canvas.height = Math.max(1, Math.floor(rect.height));

        const context = canvas.getContext('2d');

        if (!context) {
            return;
        }

        context.clearRect(0, 0, canvas.width, canvas.height);

        selectedTimestamp?.annotations.forEach((annotation) => {
            drawPayload(
                context,
                canvas,
                annotation.payload,
                annotation.payload.color ?? '#ef4444',
            );
        });

        drawPayload(
            context,
            canvas,
            {
                arrowStrokes: draftArrowStrokes,
                strokes: draftStrokes,
                width: lineWidth,
            },
            drawColor,
        );

        if (activeStroke) {
            drawPayload(
                context,
                canvas,
                { strokes: [activeStroke], width: lineWidth },
                drawColor,
            );
        }

        if (activeArrowStroke) {
            drawPayload(
                context,
                canvas,
                { arrowStrokes: [activeArrowStroke], width: lineWidth },
                drawColor,
            );
        }

        const now = performance.now();
        laserStrokes.forEach((laserStroke) => {
            const opacity = laserStroke.releasedAt
                ? Math.max(
                      0,
                      1 -
                          (now - laserStroke.releasedAt) /
                              laserStroke.fadeDurationMs,
                  )
                : 1;

            drawLaserStroke(
                context,
                canvas,
                laserStroke.points,
                opacity,
                laserStroke.width,
            );
        });
    }, [
        activeStroke,
        activeArrowStroke,
        draftArrowStrokes,
        draftStrokes,
        drawColor,
        drawLaserStroke,
        drawPayload,
        laserStrokes,
        lineWidth,
        selectedTimestamp,
    ]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
        }

        youtubePlayerRef.current?.setPlaybackRate(playbackRate);
    }, [playbackRate]);

    useEffect(() => {
        const video = videoRef.current;

        if (!video) {
            return;
        }

        const syncDuration = () => setDuration(video.duration || 0);
        const syncPlaying = () => setIsPlaying(!video.paused);

        video.addEventListener('loadedmetadata', syncDuration);
        video.addEventListener('play', syncPlaying);
        video.addEventListener('pause', syncPlaying);
        video.addEventListener('ended', syncPlaying);
        syncDuration();
        syncPlaying();

        return () => {
            video.removeEventListener('loadedmetadata', syncDuration);
            video.removeEventListener('play', syncPlaying);
            video.removeEventListener('pause', syncPlaying);
            video.removeEventListener('ended', syncPlaying);
        };
    }, [vod.media_url]);

    useEffect(() => {
        const videoId = vod.external_id;

        if (!videoId || !youtubeMountRef.current) {
            return;
        }

        let disposed = false;

        loadYouTubeApi().then(() => {
            if (disposed || !window.YT?.Player || !youtubeMountRef.current) {
                return;
            }

            youtubePlayerRef.current?.destroy();
            youtubePlayerRef.current = new window.YT.Player(
                youtubeMountRef.current,
                {
                    videoId,
                    playerVars: {
                        controls: 0,
                        modestbranding: 1,
                        rel: 0,
                        playsinline: 1,
                        start: Number(vod.metadata?.youtube_start_seconds ?? 0),
                    },
                    events: {
                        onReady: () => {
                            const player = youtubePlayerRef.current;

                            if (!player) {
                                return;
                            }

                            player.setPlaybackRate(playbackRate);
                            setDuration(player.getDuration() || 0);
                            setCurrentTime(player.getCurrentTime() || 0);
                        },
                        onStateChange: (event) => {
                            setIsPlaying(
                                event.data === window.YT?.PlayerState.PLAYING,
                            );
                        },
                    },
                },
            );
        });

        return () => {
            disposed = true;
            youtubePlayerRef.current?.destroy();
            youtubePlayerRef.current = null;
        };
    }, [playbackRate, vod.external_id, vod.metadata]);

    useEffect(() => {
        if (!vod.external_id) {
            return;
        }

        const timer = window.setInterval(() => {
            const player = youtubePlayerRef.current;

            if (!player) {
                return;
            }

            setCurrentTime(player.getCurrentTime() || 0);
            setDuration(player.getDuration() || 0);
        }, 250);

        return () => window.clearInterval(timer);
    }, [vod.external_id]);

    useEffect(() => {
        const handleFullscreenChange = () => {
            setIsFullscreen(
                document.fullscreenElement === reviewSurfaceRef.current,
            );
            redrawCanvas();
        };

        document.addEventListener('fullscreenchange', handleFullscreenChange);

        return () =>
            document.removeEventListener(
                'fullscreenchange',
                handleFullscreenChange,
            );
    }, [redrawCanvas]);

    useEffect(() => {
        redrawCanvas();
    }, [redrawCanvas]);

    useEffect(() => {
        if (laserStrokes.length === 0) {
            return;
        }

        let animationFrame = 0;

        const tick = () => {
            const now = performance.now();
            setLaserStrokes((strokes) =>
                strokes.filter(
                    (stroke) =>
                        stroke.releasedAt === null ||
                        now - stroke.releasedAt < stroke.fadeDurationMs,
                ),
            );
            redrawCanvas();
            animationFrame = window.requestAnimationFrame(tick);
        };

        animationFrame = window.requestAnimationFrame(tick);

        return () => window.cancelAnimationFrame(animationFrame);
    }, [laserStrokes.length, redrawCanvas]);

    const sortedAssets = useMemo(() => {
        const maps = [...loLAssets.maps].sort((a, b) => {
            const aId = Number(a.data?.mapId ?? 0);
            const bId = Number(b.data?.mapId ?? 0);
            // Current Summoner's Rift (11) should always be first
            if (aId === 11) return -1;
            if (bId === 11) return 1;
            return a.name.localeCompare(b.name);
        });

        return {
            champions: loLAssets.champions.slice(0, 32),
            summonerSpells: loLAssets.summonerSpells.slice(0, 16),
            maps,
        };
    }, [loLAssets]);

    function seek(seconds: number) {
        if (videoRef.current) {
            videoRef.current.currentTime = seconds;
            videoRef.current.pause();
        }

        if (youtubePlayerRef.current) {
            youtubePlayerRef.current.seekTo(seconds, true);
        }

        setCurrentTime(seconds);
    }

    function togglePlayback() {
        if (videoRef.current) {
            if (videoRef.current.paused) {
                void videoRef.current.play();
            } else {
                videoRef.current.pause();
            }

            return;
        }

        const youtubePlayer = youtubePlayerRef.current;

        if (!youtubePlayer) {
            return;
        }

        if (isPlaying) {
            youtubePlayer.pauseVideo();
        } else {
            youtubePlayer.playVideo();
        }
    }

    function skipBy(seconds: number) {
        const nextTime = Math.max(0, Math.min(duration, currentTime + seconds));
        seek(nextTime);
    }

    function toggleFullscreen() {
        const surface = reviewSurfaceRef.current;

        if (!surface) {
            return;
        }

        if (document.fullscreenElement === surface) {
            void document.exitFullscreen();
        } else {
            void surface.requestFullscreen();
        }
    }

    function submitTimestamp(event: FormEvent) {
        event.preventDefault();
        timestampForm.setData('time_seconds', currentTime);
        router.post(
            `/vods/${vod.id}/timestamps`,
            {
                ...timestampForm.data,
                time_seconds: currentTime,
            },
            {
                preserveScroll: true,
                onSuccess: () => timestampForm.reset('label', 'notes', 'tags'),
            },
        );
    }

    function saveAnnotation() {
        if (
            !selectedTimestampId ||
            (draftStrokes.length === 0 && draftArrowStrokes.length === 0)
        ) {
            return;
        }

        router.post(
            `/vods/${vod.id}/annotations`,
            {
                timestamp_id: selectedTimestampId,
                type: 'drawing',
                frame_time_seconds: currentTime,
                payload: {
                    color: drawColor,
                    arrowStrokes: draftArrowStrokes,
                    width: lineWidth,
                    strokes: draftStrokes,
                },
            },
            {
                preserveScroll: true,
                onSuccess: () => {
                    setDraftStrokes([]);
                    setDraftArrowStrokes([]);
                },
            },
        );
    }

    function normalizedPoint(event: PointerEvent<HTMLCanvasElement>) {
        const rect = event.currentTarget.getBoundingClientRect();

        return {
            x: Math.max(
                0,
                Math.min(1, (event.clientX - rect.left) / rect.width),
            ),
            y: Math.max(
                0,
                Math.min(1, (event.clientY - rect.top) / rect.height),
            ),
        };
    }

    function pointerDown(event: PointerEvent<HTMLCanvasElement>) {
        if (!hasVisualReviewSurface) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        const point = normalizedPoint(event);

        if (tool === 'draw') {
            setActiveStroke([point]);
        }

        if (tool === 'arrow') {
            setActiveArrowStroke([point]);
        }

        if (tool === 'laser') {
            setLaserStrokes((strokes) => [
                ...strokes,
                {
                    id: Date.now(),
                    points: [point],
                    releasedAt: null,
                    width: lineWidth,
                    fadeDurationMs: laserFadeDurations[laserFadePreset],
                },
            ]);
        }
    }

    function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
        if (tool === 'draw' && activeStroke) {
            setActiveStroke([...activeStroke, normalizedPoint(event)]);
        }

        if (tool === 'arrow' && activeArrowStroke) {
            setActiveArrowStroke([
                ...activeArrowStroke,
                normalizedPoint(event),
            ]);
        }

        if (tool === 'laser') {
            const point = normalizedPoint(event);
            setLaserStrokes((strokes) =>
                strokes.map((stroke, index) =>
                    index === strokes.length - 1 && stroke.releasedAt === null
                        ? {
                              ...stroke,
                              points: [...stroke.points, point],
                          }
                        : stroke,
                ),
            );
        }
    }

    function pointerUp() {
        if (activeStroke && activeStroke.length > 1) {
            setDraftStrokes((strokes) => [...strokes, activeStroke]);
        }

        if (activeArrowStroke && activeArrowStroke.length > 1) {
            setDraftArrowStrokes((arrows) => [...arrows, activeArrowStroke]);
        }

        if (tool === 'laser') {
            const releasedAt = performance.now();
            setLaserStrokes((strokes) =>
                strokes.map((stroke, index) =>
                    index === strokes.length - 1 && stroke.releasedAt === null
                        ? { ...stroke, releasedAt }
                        : stroke,
                ),
            );
        }

        setActiveStroke(null);
        setActiveArrowStroke(null);
    }

    const renderPlayerControls = (placement: 'inline' | 'fullscreen') => {
        const isFullscreenPlacement = placement === 'fullscreen';
        const buttonClass = cn(
            'rounded p-2',
            isFullscreenPlacement
                ? 'text-white hover:bg-white/10'
                : 'text-foreground hover:bg-accent',
        );
        const rateButtonClass = (rate: number) =>
            cn(
                'rounded px-2 py-1 text-xs',
                isFullscreenPlacement
                    ? 'text-zinc-300 hover:bg-white/10'
                    : 'text-muted-foreground hover:bg-accent',
                playbackRate === rate &&
                    'bg-cyan-400 text-black hover:bg-cyan-400',
            );

        return (
            <div
                className={cn(
                    isFullscreenPlacement
                        ? 'border-t border-white/10 bg-black px-4 py-3 text-white shadow-2xl'
                        : 'border-t bg-card px-4 py-3',
                )}
            >
                <input
                    type="range"
                    min={0}
                    max={Math.max(1, duration)}
                    step={0.1}
                    value={Math.min(currentTime, Math.max(1, duration))}
                    onChange={(event) =>
                        seek(Number(event.currentTarget.value))
                    }
                    className="mb-3 h-1 w-full accent-cyan-400"
                    aria-label="Seek"
                />
                <div className="flex flex-wrap items-center gap-3">
                    <button
                        type="button"
                        className={buttonClass}
                        onClick={() => skipBy(-10)}
                        aria-label="Back 10 seconds"
                    >
                        <SkipBack className="size-5" />
                    </button>
                    <button
                        type="button"
                        className={buttonClass}
                        onClick={togglePlayback}
                        aria-label={isPlaying ? 'Pause' : 'Play'}
                    >
                        {isPlaying ? (
                            <Pause className="size-5" />
                        ) : (
                            <Play className="size-5" />
                        )}
                    </button>
                    <button
                        type="button"
                        className={buttonClass}
                        onClick={() => skipBy(10)}
                        aria-label="Forward 10 seconds"
                    >
                        <SkipForward className="size-5" />
                    </button>
                    <span
                        className={cn(
                            'min-w-28 text-sm tabular-nums',
                            isFullscreenPlacement
                                ? 'text-zinc-300'
                                : 'text-muted-foreground',
                        )}
                    >
                        {formatTime(currentTime)} / {formatTime(duration)}
                    </span>
                    <div className="ml-auto flex flex-wrap items-center gap-2">
                        {[0.5, 1, 1.5, 2].map((rate) => (
                            <button
                                key={rate}
                                type="button"
                                className={rateButtonClass(rate)}
                                onClick={() => setPlaybackRate(rate)}
                            >
                                {rate}x
                            </button>
                        ))}
                        <button
                            type="button"
                            className={cn(
                                buttonClass,
                                showMapOverlay &&
                                    'bg-cyan-400 text-black hover:bg-cyan-400',
                            )}
                            onClick={() =>
                                setShowMapOverlay((visible) => !visible)
                            }
                            aria-label={
                                showMapOverlay
                                    ? 'Hide map overlay'
                                    : 'Show map overlay'
                            }
                        >
                            <Map className="size-5" />
                        </button>
                        <button
                            type="button"
                            className={buttonClass}
                            onClick={toggleFullscreen}
                            aria-label={
                                isFullscreen ? 'Exit fullscreen' : 'Fullscreen'
                            }
                        >
                            <Maximize2 className="size-5" />
                        </button>
                    </div>
                </div>
            </div>
        );
    };

    return (
        <>
            <Head title={vod.title} />
            <main className="grid h-full min-h-screen grid-rows-[auto_minmax(0,1fr)] bg-background">
                <header className="flex flex-col gap-3 border-b px-4 py-3 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 items-center gap-3">
                        <Button variant="ghost" size="icon" asChild>
                            <Link href="/vods">
                                <ArrowLeft />
                            </Link>
                        </Button>
                        <div className="min-w-0">
                            <h1 className="truncate text-lg font-semibold">
                                {vod.title}
                            </h1>
                            <p className="text-sm text-muted-foreground">
                                {vod.player?.name ?? 'Unassigned'} ·{' '}
                                {vod.source_type.replace('_', ' ')} ·{' '}
                                {vod.status}
                            </p>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Badge
                            variant={
                                hasVisualReviewSurface ? 'secondary' : 'outline'
                            }
                        >
                            {hasVisualReviewSurface
                                ? 'Review overlay ready'
                                : 'External or processing'}
                        </Badge>
                    </div>
                </header>

                <section className="grid min-h-0 gap-4 p-4 xl:grid-cols-[minmax(0,1fr)_360px]">
                    <div className="grid min-h-0 grid-rows-[minmax(0,1fr)_auto] gap-3">
                        <div
                            ref={reviewSurfaceRef}
                            className="fullscreen:flex fullscreen:h-screen fullscreen:w-screen fullscreen:flex-col fullscreen:rounded-none fullscreen:border-0 fullscreen:bg-black overflow-hidden rounded-lg border bg-card shadow-sm"
                        >
                            <div className="group fullscreen:min-h-0 fullscreen:flex-1 fullscreen:aspect-auto relative flex aspect-video w-full items-center justify-center overflow-hidden bg-black">
                                {vod.media_url && vod.status === 'ready' ? (
                                    <>
                                        <video
                                            ref={videoRef}
                                            src={vod.media_url}
                                            className="max-h-full max-w-full"
                                            onTimeUpdate={(event) =>
                                                setCurrentTime(
                                                    event.currentTarget
                                                        .currentTime,
                                                )
                                            }
                                        />
                                        <canvas
                                            ref={canvasRef}
                                            className={cn(
                                                'absolute inset-0 z-10 size-full',
                                                tool === 'select'
                                                    ? 'pointer-events-none'
                                                    : 'cursor-crosshair',
                                            )}
                                            onPointerDown={pointerDown}
                                            onPointerMove={pointerMove}
                                            onPointerUp={pointerUp}
                                            onPointerCancel={pointerUp}
                                        />
                                    </>
                                ) : vod.embed_url ? (
                                    <>
                                        <div
                                            ref={youtubeMountRef}
                                            className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full"
                                        />
                                        <canvas
                                            ref={canvasRef}
                                            className={cn(
                                                'absolute inset-0 z-10 size-full',
                                                tool === 'select'
                                                    ? 'pointer-events-none'
                                                    : 'cursor-crosshair',
                                            )}
                                            onPointerDown={pointerDown}
                                            onPointerMove={pointerMove}
                                            onPointerUp={pointerUp}
                                            onPointerCancel={pointerUp}
                                        />
                                    </>
                                ) : (
                                    <div className="text-center text-sm text-muted-foreground">
                                        This VOD is {vod.status}. Downloaded
                                        media will appear here when import
                                        finishes.
                                    </div>
                                )}
                                {showMapOverlay && hasVisualReviewSurface && (
                                    <div className="pointer-events-none absolute inset-0 z-[9] flex items-center justify-center bg-black/30 p-6">
                                        <div className="aspect-square h-[min(72vh,72vw)] max-h-[680px] rounded-lg border border-white/25 bg-zinc-950/85 p-4 shadow-2xl backdrop-blur">
                                            {sortedAssets.maps[0]?.image_url ? (
                                                <img
                                                    src={
                                                        sortedAssets.maps[0]
                                                            .image_url
                                                    }
                                                    alt=""
                                                    className="size-full rounded object-contain"
                                                />
                                            ) : (
                                                <div className="relative size-full overflow-hidden rounded border border-white/20 bg-[#14221f]">
                                                    <div className="absolute inset-[8%] rotate-45 rounded-[2rem] border border-emerald-300/40" />
                                                    <div className="absolute top-[13%] left-[13%] size-20 rounded-full border border-cyan-300/50 bg-cyan-400/15" />
                                                    <div className="absolute right-[13%] bottom-[13%] size-20 rounded-full border border-red-300/50 bg-red-400/15" />
                                                    <div className="absolute top-[44%] left-[44%] size-16 rounded-full border border-amber-300/60 bg-amber-300/10" />
                                                    <div className="absolute inset-x-[18%] top-1/2 h-px rotate-[-35deg] bg-emerald-300/40" />
                                                    <div className="absolute inset-x-[18%] top-1/2 h-px rotate-[35deg] bg-emerald-300/40" />
                                                    <div className="absolute inset-0 flex items-center justify-center bg-black/10 text-center text-sm font-medium text-zinc-100">
                                                        {sortedAssets.maps[0]
                                                            ?.name ??
                                                            'Summoner’s Rift'}
                                                    </div>
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                )}
                                {hasVisualReviewSurface && (
                                    <>
                                        {isFullscreen && (
                                            <div className="absolute top-3 left-3 z-20 flex max-h-[calc(100vh-120px)] flex-col overflow-y-auto rounded-md border border-white/20 bg-black/75 shadow-lg backdrop-blur">
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        'flex size-10 items-center justify-center text-white hover:bg-white/15',
                                                        tool === 'select' &&
                                                            'bg-emerald-500 text-black hover:bg-emerald-500',
                                                    )}
                                                    onClick={() =>
                                                        setTool('select')
                                                    }
                                                    aria-label="Select"
                                                >
                                                    <MousePointer2 className="size-5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        'flex size-10 items-center justify-center text-white hover:bg-white/15',
                                                        tool === 'draw' &&
                                                            'bg-emerald-500 text-black hover:bg-emerald-500',
                                                    )}
                                                    onClick={() =>
                                                        setTool('draw')
                                                    }
                                                    aria-label="Draw"
                                                >
                                                    <Pencil className="size-5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        'flex size-10 items-center justify-center text-white hover:bg-white/15',
                                                        tool === 'arrow' &&
                                                            'bg-emerald-500 text-black hover:bg-emerald-500',
                                                    )}
                                                    onClick={() =>
                                                        setTool('arrow')
                                                    }
                                                    aria-label="Arrow"
                                                >
                                                    <ArrowUpRight className="size-5" />
                                                </button>
                                                <button
                                                    type="button"
                                                    className={cn(
                                                        'flex size-10 items-center justify-center text-white hover:bg-white/15',
                                                        tool === 'laser' &&
                                                            'bg-emerald-500 text-black hover:bg-emerald-500',
                                                    )}
                                                    onClick={() =>
                                                        setTool('laser')
                                                    }
                                                    aria-label="Laser"
                                                >
                                                    <Timer className="size-5" />
                                                </button>

                                                <div className="h-px bg-white/20" />

                                                {colors.map((color) => (
                                                    <button
                                                        key={color}
                                                        type="button"
                                                        className={cn(
                                                            'flex size-10 items-center justify-center hover:bg-white/15',
                                                            drawColor ===
                                                                color &&
                                                                'bg-white/20',
                                                        )}
                                                        onClick={() =>
                                                            setDrawColor(color)
                                                        }
                                                        aria-label={`Use ${color}`}
                                                    >
                                                        <span
                                                            className="size-6 rounded-sm border border-white/50"
                                                            style={{
                                                                backgroundColor:
                                                                    color,
                                                            }}
                                                        />
                                                    </button>
                                                ))}

                                                <div className="h-px bg-white/20" />

                                                {lineWidths.map((width) => (
                                                    <button
                                                        key={width}
                                                        type="button"
                                                        className={cn(
                                                            'flex size-10 items-center justify-center text-xs text-white hover:bg-white/15',
                                                            lineWidth ===
                                                                width &&
                                                                'bg-cyan-400 text-black hover:bg-cyan-400',
                                                        )}
                                                        onClick={() =>
                                                            setLineWidth(width)
                                                        }
                                                        aria-label={`Use ${width}px line width`}
                                                    >
                                                        {width}
                                                    </button>
                                                ))}

                                                <div className="h-px bg-white/20" />

                                                {(
                                                    [
                                                        'short',
                                                        'medium',
                                                        'long',
                                                    ] as LaserFadePreset[]
                                                ).map((preset) => (
                                                    <button
                                                        key={preset}
                                                        type="button"
                                                        className={cn(
                                                            'flex h-9 w-10 items-center justify-center text-[10px] text-white uppercase hover:bg-white/15',
                                                            laserFadePreset ===
                                                                preset &&
                                                                'bg-cyan-400 text-black hover:bg-cyan-400',
                                                        )}
                                                        onClick={() =>
                                                            setLaserFadePreset(
                                                                preset,
                                                            )
                                                        }
                                                        aria-label={`Use ${preset} laser fade`}
                                                    >
                                                        {preset[0]}
                                                    </button>
                                                ))}

                                                <div className="h-px bg-white/20" />

                                                <button
                                                    type="button"
                                                    className="flex size-10 items-center justify-center text-white hover:bg-white/15"
                                                    onClick={() => {
                                                        setDraftStrokes([]);
                                                        setDraftArrowStrokes(
                                                            [],
                                                        );
                                                        setActiveStroke(null);
                                                        setActiveArrowStroke(
                                                            null,
                                                        );
                                                        setLaserStrokes([]);
                                                    }}
                                                    aria-label="Delete unsaved marks"
                                                >
                                                    <Trash2 className="size-5" />
                                                </button>
                                            </div>
                                        )}
                                    </>
                                )}
                            </div>

                            {hasVisualReviewSurface &&
                                renderPlayerControls(
                                    isFullscreen ? 'fullscreen' : 'inline',
                                )}
                        </div>

                        <div className="flex flex-wrap items-center gap-2 rounded-lg border bg-card p-3">
                            <Button
                                variant={
                                    tool === 'select' ? 'default' : 'outline'
                                }
                                size="sm"
                                onClick={() => setTool('select')}
                            >
                                <MousePointer2 />
                                Select
                            </Button>
                            <Button
                                variant={
                                    tool === 'draw' ? 'default' : 'outline'
                                }
                                size="sm"
                                disabled={!hasVisualReviewSurface}
                                onClick={() => setTool('draw')}
                            >
                                <Pencil />
                                Draw
                            </Button>
                            <Button
                                variant={
                                    tool === 'arrow' ? 'default' : 'outline'
                                }
                                size="sm"
                                disabled={!hasVisualReviewSurface}
                                onClick={() => setTool('arrow')}
                            >
                                <ArrowUpRight />
                                Arrow
                            </Button>
                            <Button
                                variant={
                                    tool === 'laser' ? 'default' : 'outline'
                                }
                                size="sm"
                                disabled={!hasVisualReviewSurface}
                                onClick={() => setTool('laser')}
                            >
                                <Timer />
                                Laser
                            </Button>
                            <div className="flex gap-1">
                                {colors.map((color) => (
                                    <button
                                        key={color}
                                        type="button"
                                        className={cn(
                                            'size-7 rounded-md border',
                                            drawColor === color &&
                                                'ring-2 ring-ring',
                                        )}
                                        style={{ backgroundColor: color }}
                                        onClick={() => setDrawColor(color)}
                                        aria-label={`Use ${color}`}
                                    />
                                ))}
                            </div>
                            <div className="flex items-center gap-1 rounded-md border px-1 py-1">
                                {lineWidths.map((width) => (
                                    <button
                                        key={width}
                                        type="button"
                                        className={cn(
                                            'flex h-7 w-8 items-center justify-center rounded-sm text-xs text-muted-foreground hover:bg-accent',
                                            lineWidth === width &&
                                                'bg-primary text-primary-foreground hover:bg-primary',
                                        )}
                                        onClick={() => setLineWidth(width)}
                                        aria-label={`Use ${width}px line width`}
                                    >
                                        {width}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-1 rounded-md border px-1 py-1">
                                {(
                                    [
                                        'short',
                                        'medium',
                                        'long',
                                    ] as LaserFadePreset[]
                                ).map((preset) => (
                                    <button
                                        key={preset}
                                        type="button"
                                        className={cn(
                                            'h-7 rounded-sm px-2 text-xs text-muted-foreground capitalize hover:bg-accent',
                                            laserFadePreset === preset &&
                                                'bg-primary text-primary-foreground hover:bg-primary',
                                        )}
                                        onClick={() =>
                                            setLaserFadePreset(preset)
                                        }
                                        aria-label={`Use ${preset} laser fade`}
                                    >
                                        {preset}
                                    </button>
                                ))}
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                disabled={
                                    !draftStrokes.length &&
                                    !draftArrowStrokes.length
                                }
                                onClick={() => {
                                    setDraftStrokes([]);
                                    setDraftArrowStrokes([]);
                                }}
                            >
                                <Eraser />
                                Clear draft
                            </Button>
                            <Button
                                size="sm"
                                disabled={
                                    !selectedTimestampId ||
                                    (!draftStrokes.length &&
                                        !draftArrowStrokes.length)
                                }
                                onClick={saveAnnotation}
                            >
                                <Save />
                                Save annotation
                            </Button>
                            {!hasFrameAccurateMedia &&
                                hasVisualReviewSurface && (
                                    <p className="text-sm text-muted-foreground">
                                        YouTube embed overlays are visual review
                                        marks. Download the VOD for
                                        frame-accurate saved annotations.
                                    </p>
                                )}
                            {!hasVisualReviewSurface && (
                                <p className="text-sm text-muted-foreground">
                                    Drawing and laser tools are available after
                                    the VOD is ready.
                                </p>
                            )}
                        </div>

                    </div>

                    <aside className="grid min-h-0 gap-4 overflow-y-auto">
                        <Card className="rounded-lg">
                            <CardHeader>
                                <CardTitle>Add Timestamp</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <form
                                    className="grid gap-3"
                                    onSubmit={submitTimestamp}
                                >
                                    <div className="grid gap-2">
                                        <Label htmlFor="label">Label</Label>
                                        <Input
                                            id="label"
                                            value={timestampForm.data.label}
                                            onChange={(event) =>
                                                timestampForm.setData(
                                                    'label',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="notes">Notes</Label>
                                        <textarea
                                            id="notes"
                                            className="min-h-20 rounded-md border bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                            value={timestampForm.data.notes}
                                            onChange={(event) =>
                                                timestampForm.setData(
                                                    'notes',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                    <div className="grid gap-2">
                                        <Label htmlFor="tags">Tags</Label>
                                        <Input
                                            id="tags"
                                            placeholder="macro, lane, fight"
                                            value={timestampForm.data.tags}
                                            onChange={(event) =>
                                                timestampForm.setData(
                                                    'tags',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        disabled={timestampForm.processing}
                                    >
                                        <Plus />
                                        Add at {formatTime(currentTime)}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>

                        <Card className="rounded-lg">
                            <CardHeader>
                                <CardTitle>Timestamps</CardTitle>
                            </CardHeader>
                            <CardContent className="grid gap-2">
                                {timestamps.map((timestamp) => (
                                    <button
                                        key={timestamp.id}
                                        type="button"
                                        className={cn(
                                            'rounded-md border p-3 text-left transition hover:border-primary/50',
                                            selectedTimestampId ===
                                                timestamp.id &&
                                                'border-primary bg-primary/5',
                                        )}
                                        onClick={() => {
                                            setSelectedTimestampId(
                                                timestamp.id,
                                            );
                                            seek(timestamp.time_seconds);
                                        }}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium">
                                                {timestamp.label}
                                            </span>
                                            <span className="text-sm text-muted-foreground">
                                                {formatTime(
                                                    timestamp.time_seconds,
                                                )}
                                            </span>
                                        </div>
                                        {timestamp.notes && (
                                            <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                                                {timestamp.notes}
                                            </p>
                                        )}
                                        <div className="mt-2 flex flex-wrap gap-1">
                                            {timestamp.tags.map((tag) => (
                                                <Badge
                                                    key={tag}
                                                    variant="outline"
                                                >
                                                    {tag}
                                                </Badge>
                                            ))}
                                            {timestamp.annotations.length >
                                                0 && (
                                                <Badge variant="secondary">
                                                    {
                                                        timestamp.annotations
                                                            .length
                                                    }{' '}
                                                    drawings
                                                </Badge>
                                            )}
                                        </div>
                                    </button>
                                ))}
                            </CardContent>
                        </Card>
                    </aside>
                </section>
            </main>
        </>
    );
}

function formatTime(seconds: number) {
    const safeSeconds = Number.isFinite(seconds) ? seconds : 0;
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = Math.floor(safeSeconds % 60);

    return `${minutes}:${String(remainder).padStart(2, '0')}`;
}
