import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import {
    ArrowUpRight,
    ChevronRight,
    Download,
    Eraser,
    Eye,
    Expand,
    MapIcon,
    MessageCircle,
    MessageSquare,
    MousePointer2,
    Pause,
    Pencil,
    Play,
    Plus,
    Radio,
    Save,
    Send,
    SkipBack,
    SkipForward,
    Timer,
    Trash2,
    Users,
    Volume2,
    VolumeX,
    X,
    Youtube,
    Zap,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FormEvent, PointerEvent } from 'react';
import StrategyModal from '@/components/strategy-modal';
import type { StrategyModalPayload } from '@/components/strategy-modal';
import { cn } from '@/lib/utils';
import type {
    AnnotationPayload,
    GameAssets,
    Student,
    TimestampItem,
    VodDetail,
} from '@/types';

type Props = {
    vod: VodDetail;
    timestamps: TimestampItem[];
    gameAssets: GameAssets;
    students: Student[];
};

type Tool = 'select' | 'draw' | 'arrow' | 'laser';

function LaserPointerIcon({ className }: { className?: string }) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            className={className}
            aria-hidden="true"
        >
            <path d="M3 12h12" />
            <circle cx="17" cy="12" r="2.2" fill="currentColor" />
            <path d="M17 3.5v4" />
            <path d="M17 16.5v4" />
            <path d="M10.5 5.5 14 8" />
            <path d="M10.5 18.5 14 16" />
            <path d="M23 12h-2.5" />
            <path d="M20 5.5 18.5 8" />
            <path d="M20 18.5 18.5 16" />
        </svg>
    );
}

type LaserStroke = {
    id: number;
    points: Stroke;
    releasedAt: number | null;
    width: number;
    fadeDurationMs: number;
    color: string;
};

type Stroke = Array<{ x: number; y: number }>;

type RemoteStroke = {
    strokeId: number;
    tool: 'draw' | 'arrow' | 'laser';
    points: Stroke;
    color: string;
    width: number;
    active: boolean;
};

type ChatMsg = {
    id: string;
    userId: number;
    userName: string;
    message: string;
    sentAt: string;
};

type PresenceMember = { id: number; name: string; role: string };

const shortcutTools: Tool[] = ['select', 'draw', 'arrow', 'laser'];

function isTypingTarget(target: EventTarget | null) {
    if (!(target instanceof HTMLElement)) {
        return false;
    }

    const tagName = target.tagName.toLowerCase();

    return (
        tagName === 'input' ||
        tagName === 'textarea' ||
        tagName === 'select' ||
        target.isContentEditable
    );
}

type YouTubePlayer = {
    playVideo: () => void;
    pauseVideo: () => void;
    seekTo: (seconds: number, allowSeekAhead: boolean) => void;
    getCurrentTime: () => number;
    getDuration: () => number;
    setPlaybackRate: (rate: number) => void;
    setVolume: (volume: number) => void;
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
    '#ff2d55',
    '#ff7a00',
    '#ffd60a',
    '#22c55e',
    '#06b6d4',
    '#3b82f6',
    '#a855f7',
    '#ffffff',
];

const lineWidths = [2, 4, 6, 8];

const defaultStrategyMapImageUrl =
    'https://ddragon.leagueoflegends.com/cdn/16.9.1/img/map/map11.png';

const laserFadeDurations = {
    short: 700,
    medium: 1400,
    long: 2400,
};

type LaserFadePreset = keyof typeof laserFadeDurations;

const categoryColors: Record<string, string> = {
    mistake: '#ff4d6a',
    macro: '#ffb13d',
    good: '#2fd6a6',
    call: '#3bb6f7',
    fight: '#a78bfa',
};

const categoryDot = (tags: string[]) => {
    for (const tag of tags) {
        const lower = tag.toLowerCase();

        if (lower.includes('mistake')) {
            return categoryColors.mistake;
        }

        if (lower.includes('macro')) {
            return categoryColors.macro;
        }

        if (lower.includes('good')) {
            return categoryColors.good;
        }

        if (lower.includes('call')) {
            return categoryColors.call;
        }

        if (lower.includes('fight')) {
            return categoryColors.fight;
        }
    }

    return '#a78bfa';
};

const categoryLabel = (tags: string[]) => {
    if (tags.length === 0) {
        return 'Note';
    }

    const first = tags[0];

    return first.charAt(0).toUpperCase() + first.slice(1);
};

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

export default function VodShow({
    vod,
    timestamps,
    gameAssets,
    students,
}: Props) {
    const { auth } = usePage<{
        auth: { user: { id: number; role: 'coach' | 'student' } };
    }>().props;
    const isCoach = auth.user.role === 'coach';
    const readOnly =
        auth.user.role === 'student' && vod.user?.id !== auth.user.id;

    const videoRef = useRef<HTMLVideoElement | null>(null);
    const reviewSurfaceRef = useRef<HTMLDivElement | null>(null);
    const youtubeMountRef = useRef<HTMLDivElement | null>(null);
    const youtubePlayerRef = useRef<YouTubePlayer | null>(null);
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const remoteCanvasRef = useRef<HTMLCanvasElement | null>(null);
    const [currentTime, setCurrentTime] = useState(0);
    const [duration, setDuration] = useState(vod.duration_seconds ?? 0);
    const [isPlaying, setIsPlaying] = useState(false);
    const [isFullscreen, setIsFullscreen] = useState(false);
    const [playbackRate, setPlaybackRate] = useState(1);
    const [selectedTimestampId, setSelectedTimestampId] = useState<
        number | null
    >(timestamps[0]?.id ?? null);
    const [tool, setTool] = useState<Tool>('select');
    const [drawColor, setDrawColor] = useState(colors[0]);
    const drawColorRef = useRef(colors[0]);
    const [lineWidth, setLineWidth] = useState(4);
    const [laserFadePreset, setLaserFadePreset] =
        useState<LaserFadePreset>('medium');
    const [volume, setVolume] = useState(1);
    const [isMuted, setIsMuted] = useState(false);
    const [draftStrokes, setDraftStrokes] = useState<Stroke[]>([]);
    const [draftArrowStrokes, setDraftArrowStrokes] = useState<Stroke[]>([]);
    const [activeStroke, setActiveStroke] = useState<Stroke | null>(null);
    const [activeArrowStroke, setActiveArrowStroke] = useState<Stroke | null>(
        null,
    );
    const [laserStrokes, setLaserStrokes] = useState<LaserStroke[]>([]);
    const [showSharePanel, setShowSharePanel] = useState(false);
    const [selectedStudentIds, setSelectedStudentIds] = useState<Set<number>>(
        new Set(vod.shared_with?.map((s) => s.id) ?? []),
    );
    const shareForm = useForm({ student_ids: [] as number[] });
    const [showStrategyModal, setShowStrategyModal] = useState(false);
    const selectedTimestamp =
        timestamps.find((timestamp) => timestamp.id === selectedTimestampId) ??
        null;
    const reviewMembers = vod.review_session?.members ?? [];
    const hasVisualReviewSurface = Boolean(
        vod.status === 'ready' && (vod.media_url || vod.embed_url),
    );
    const hasFrameAccurateMedia = Boolean(
        vod.media_url && vod.status === 'ready',
    );

    // ── Live session state ──────────────────────────────────────────────────
    const [isLive, setIsLive] = useState(vod.review_session?.is_live ?? false);
    const [liveLoading, setLiveLoading] = useState(false);
    const [presenceMembers, setPresenceMembers] = useState<PresenceMember[]>(
        [],
    );
    const [remoteCursor, setRemoteCursor] = useState<{
        x: number;
        y: number;
    } | null>(null);
    const [remoteVersion, setRemoteVersion] = useState(0);
    const remoteStrokesRef = useRef<Map<number, RemoteStroke>>(new Map());

    const channelRef = useRef<any>(null);
    const receivingSyncRef = useRef(false);
    const lastCursorBroadcastRef = useRef(0);
    const lastDrawBroadcastRef = useRef(0);
    const activeStrokeIdRef = useRef(0);
    const activeLaserStrokeIdRef = useRef<number | null>(null);

    // ── Chat state ──────────────────────────────────────────────────────────
    const [showChat, setShowChat] = useState(false);
    const [chatMessages, setChatMessages] = useState<ChatMsg[]>([]);
    const [chatInput, setChatInput] = useState('');
    const chatEndRef = useRef<HTMLDivElement | null>(null);

    // ── Echo presence channel ───────────────────────────────────────────────
    useEffect(() => {
        if (!vod.review_session) {
            return;
        }

        let mounted = true;

        import('@/echo').then(({ default: echo }) => {
            if (!mounted) {
                return;
            }

            const channel = echo.join(`review.${vod.id}`);
            channelRef.current = channel;

            channel
                .here((members: PresenceMember[]) => {
                    if (mounted) {
                        setPresenceMembers(members);
                    }
                })
                .joining((member: PresenceMember) => {
                    if (mounted) {
                        setPresenceMembers((prev) => [...prev, member]);
                    }
                })
                .leaving((member: PresenceMember) => {
                    if (mounted) {
                        setPresenceMembers((prev) =>
                            prev.filter((m) => m.id !== member.id),
                        );
                    }
                })
                // Server-broadcast events
                .listen('.live.started', () => {
                    if (mounted) {
                        setIsLive(true);
                    }
                })
                .listen('.live.ended', () => {
                    if (mounted) {
                        setIsLive(false);
                        // Clear all remote drawing state when session ends
                        remoteStrokesRef.current.clear();
                        setRemoteVersion((v) => v + 1);
                        setRemoteCursor(null);
                    }
                })
                .listen(
                    '.playback.sync',
                    (data: { current_time: number; is_playing: boolean }) => {
                        if (!mounted || isCoach) {
                            return;
                        }

                        receivingSyncRef.current = true;
                        const time = data.current_time;

                        if (videoRef.current) {
                            videoRef.current.currentTime = time;

                            if (data.is_playing) {
                                void videoRef.current.play();
                            } else {
                                videoRef.current.pause();
                            }
                        }

                        if (youtubePlayerRef.current) {
                            youtubePlayerRef.current.seekTo(time, true);

                            if (data.is_playing) {
                                youtubePlayerRef.current.playVideo();
                            } else {
                                youtubePlayerRef.current.pauseVideo();
                            }
                        }

                        setCurrentTime(time);
                        setTimeout(() => {
                            receivingSyncRef.current = false;
                        }, 200);
                    },
                )
                .listen(
                    '.chat.message',
                    (data: {
                        user_id: number;
                        user_name: string;
                        message: string;
                        sent_at: string;
                    }) => {
                        if (!mounted) {
                            return;
                        }

                        setChatMessages((prev) => [
                            ...prev,
                            {
                                id: `${data.user_id}-${data.sent_at}`,
                                userId: data.user_id,
                                userName: data.user_name,
                                message: data.message,
                                sentAt: data.sent_at,
                            },
                        ]);
                    },
                )
                // Client events (whispers) for high-frequency drawing/cursor
                .listenForWhisper(
                    'drawing.start',
                    (data: {
                        strokeId: number;
                        tool: string;
                        point: { x: number; y: number };
                        color: string;
                        width: number;
                    }) => {
                        if (!mounted || isCoach) {
                            return;
                        }

                        remoteStrokesRef.current.set(data.strokeId, {
                            strokeId: data.strokeId,
                            tool: data.tool as RemoteStroke['tool'],
                            points: [data.point],
                            color: data.color,
                            width: data.width,
                            active: true,
                        });
                        setRemoteVersion((v) => v + 1);
                    },
                )
                .listenForWhisper(
                    'drawing.update',
                    (data: { strokeId: number; newPoints: Stroke }) => {
                        if (!mounted || isCoach) {
                            return;
                        }

                        const stroke = remoteStrokesRef.current.get(
                            data.strokeId,
                        );

                        if (stroke) {
                            stroke.points = [
                                ...stroke.points,
                                ...data.newPoints,
                            ];
                            setRemoteVersion((v) => v + 1);
                        }
                    },
                )
                .listenForWhisper(
                    'drawing.end',
                    (data: { strokeId: number }) => {
                        if (!mounted || isCoach) {
                            return;
                        }

                        const stroke = remoteStrokesRef.current.get(
                            data.strokeId,
                        );

                        if (stroke) {
                            stroke.active = false;
                            setRemoteVersion((v) => v + 1);
                        }
                    },
                )
                .listenForWhisper('drawing.clear', () => {
                    if (!mounted || isCoach) {
                        return;
                    }

                    remoteStrokesRef.current.clear();
                    setRemoteVersion((v) => v + 1);
                })
                .listenForWhisper(
                    'cursor.moved',
                    (data: { x: number; y: number }) => {
                        if (!mounted || isCoach) {
                            return;
                        }

                        setRemoteCursor({ x: data.x, y: data.y });
                    },
                )
                .listenForWhisper('cursor.left', () => {
                    if (!mounted || isCoach) {
                        return;
                    }

                    setRemoteCursor(null);
                });
        });

        return () => {
            mounted = false;
            import('@/echo').then(({ default: echo }) => {
                echo.leave(`review.${vod.id}`);
            });
            channelRef.current = null;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [vod.id, vod.review_session?.id]);

    // Auto-scroll chat to bottom
    useEffect(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }, [chatMessages]);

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

                const tailIndex = Math.max(0, stroke.length - 6);
                const tail = stroke[tailIndex];
                const tailX = tail.x * canvas.width;
                const tailY = tail.y * canvas.height;
                const angle = Math.atan2(endY - tailY, endX - tailX);
                const headLength = Math.max(
                    12,
                    Math.min(32, (payload.width ?? 3) * 4),
                );

                context.lineTo(endX, endY);
                context.stroke();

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
            color: string,
        ) => {
            context.save();
            context.globalAlpha = opacity;
            context.lineCap = 'round';
            context.lineJoin = 'round';
            context.strokeStyle = color;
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
            if (annotation.type === 'strategy') {
                return;
            }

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
                laserStroke.color,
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

    // Remote canvas — coach's live drawing for students
    const redrawRemoteCanvas = useCallback(() => {
        const canvas = remoteCanvasRef.current;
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

        remoteStrokesRef.current.forEach((rs) => {
            if (rs.points.length < 2) {
                return;
            }

            context.strokeStyle = rs.color;
            context.fillStyle = rs.color;
            context.lineWidth = rs.width;
            context.lineCap = 'round';
            context.lineJoin = 'round';

            if (rs.tool === 'draw' || rs.tool === 'laser') {
                context.save();

                if (rs.tool === 'laser') {
                    context.strokeStyle = rs.color;
                }

                drawStroke(context, canvas, rs.points);
                context.restore();
            } else if (rs.tool === 'arrow') {
                drawPayload(
                    context,
                    canvas,
                    {
                        arrowStrokes: [rs.points],
                        width: rs.width,
                        color: rs.color,
                    },
                    rs.color,
                );
            }
        });
    }, [drawStroke, drawPayload]);

    useEffect(() => {
        if (videoRef.current) {
            videoRef.current.playbackRate = playbackRate;
        }

        youtubePlayerRef.current?.setPlaybackRate(playbackRate);
    }, [playbackRate]);

    useEffect(() => {
        const effectiveVolume = isMuted ? 0 : volume;

        if (videoRef.current) {
            videoRef.current.volume = effectiveVolume;
            videoRef.current.muted = isMuted;
        }

        youtubePlayerRef.current?.setVolume(effectiveVolume * 100);
    }, [volume, isMuted]);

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
                            player.setVolume((isMuted ? 0 : volume) * 100);
                            const dur = player.getDuration() || 0;
                            setDuration(dur);
                            setCurrentTime(player.getCurrentTime() || 0);

                            if (dur && !vod.duration_seconds) {
                                void fetch(`/vods/${vod.id}/duration`, {
                                    method: 'PATCH',
                                    headers: {
                                        'Content-Type': 'application/json',
                                        'X-CSRF-TOKEN':
                                            (
                                                document.querySelector(
                                                    'meta[name="csrf-token"]',
                                                ) as HTMLMetaElement
                                            )?.content ?? '',
                                    },
                                    body: JSON.stringify({
                                        duration_seconds: dur,
                                    }),
                                });
                            }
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
    }, [
        isMuted,
        playbackRate,
        vod.duration_seconds,
        vod.external_id,
        vod.id,
        vod.metadata,
        volume,
    ]);

    useEffect(() => {
        if (!vod.external_id) {
            return;
        }

        const timer = window.setInterval(() => {
            const player = youtubePlayerRef.current;

            if (!player || typeof player.getCurrentTime !== 'function') {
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
        redrawRemoteCanvas();
    }, [redrawRemoteCanvas, remoteVersion]);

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
        const maps = [...gameAssets.maps].sort((a, b) => {
            const aId = Number(a.data?.mapId ?? 0);
            const bId = Number(b.data?.mapId ?? 0);

            if (aId === 11) {
                return -1;
            }

            if (bId === 11) {
                return 1;
            }

            return a.name.localeCompare(b.name);
        });

        return {
            characters: gameAssets.characters,
            auxiliary: gameAssets.auxiliary.slice(0, 16),
            maps,
        };
    }, [gameAssets]);
    const strategyMapImageUrl =
        sortedAssets.maps[0]?.image_url ?? defaultStrategyMapImageUrl;

    const broadcastPlayback = useCallback(
        (time: number, playing: boolean) => {
            if (!isLive || !isCoach || receivingSyncRef.current) {
                return;
            }

            void fetch(`/vods/${vod.id}/live/playback`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-TOKEN':
                        (
                            document.querySelector(
                                'meta[name="csrf-token"]',
                            ) as HTMLMetaElement
                        )?.content ?? '',
                },
                body: JSON.stringify({
                    current_time: time,
                    is_playing: playing,
                }),
            });
        },
        [isCoach, isLive, vod.id],
    );

    const seek = useCallback(
        (seconds: number) => {
            if (videoRef.current) {
                videoRef.current.currentTime = seconds;
                videoRef.current.pause();
            }

            if (youtubePlayerRef.current) {
                youtubePlayerRef.current.seekTo(seconds, true);
            }

            setCurrentTime(seconds);
            broadcastPlayback(seconds, false);
        },
        [broadcastPlayback],
    );

    const togglePlayback = useCallback(() => {
        if (videoRef.current) {
            const willPlay = videoRef.current.paused;

            if (willPlay) {
                void videoRef.current.play();
            } else {
                videoRef.current.pause();
            }

            broadcastPlayback(videoRef.current.currentTime, willPlay);

            return;
        }

        const youtubePlayer = youtubePlayerRef.current;

        if (!youtubePlayer) {
            return;
        }

        const willPlay = !isPlaying;

        if (willPlay) {
            youtubePlayer.playVideo();
        } else {
            youtubePlayer.pauseVideo();
        }

        broadcastPlayback(youtubePlayer.getCurrentTime(), willPlay);
    }, [broadcastPlayback, isPlaying]);

    const skipBy = useCallback(
        (seconds: number) => {
            const nextTime = Math.max(
                0,
                Math.min(duration, currentTime + seconds),
            );
            seek(nextTime);
        },
        [currentTime, duration, seek],
    );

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

    const saveAnnotation = useCallback(() => {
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
    }, [
        currentTime,
        draftArrowStrokes,
        draftStrokes,
        drawColor,
        lineWidth,
        selectedTimestampId,
        vod.id,
    ]);

    useEffect(() => {
        function handleKeyDown(event: KeyboardEvent) {
            const key = event.key.toLowerCase();
            const isSaveShortcut =
                (event.metaKey || event.ctrlKey) && key === 's';

            if (
                isTypingTarget(event.target) ||
                showStrategyModal ||
                event.altKey ||
                (event.metaKey && !isSaveShortcut) ||
                (event.ctrlKey && !isSaveShortcut)
            ) {
                return;
            }

            if (isSaveShortcut) {
                event.preventDefault();

                if (
                    !readOnly &&
                    selectedTimestampId &&
                    (draftStrokes.length > 0 || draftArrowStrokes.length > 0)
                ) {
                    saveAnnotation();
                }

                return;
            }

            if (!hasVisualReviewSurface) {
                return;
            }

            if (event.code === 'Space') {
                event.preventDefault();
                togglePlayback();

                return;
            }

            if (key === 'arrowleft') {
                event.preventDefault();
                skipBy(event.shiftKey ? -30 : -5);

                return;
            }

            if (key === 'arrowright') {
                event.preventDefault();
                skipBy(event.shiftKey ? 30 : 5);

                return;
            }

            if (key === 'f') {
                event.preventDefault();
                toggleFullscreen();

                return;
            }

            const toolIndex = Number(key) - 1;

            if (
                !readOnly &&
                toolIndex >= 0 &&
                toolIndex < shortcutTools.length
            ) {
                event.preventDefault();
                setTool(shortcutTools[toolIndex]);
            }
        }

        document.addEventListener('keydown', handleKeyDown);

        return () => document.removeEventListener('keydown', handleKeyDown);
    }, [
        draftArrowStrokes.length,
        draftStrokes.length,
        hasVisualReviewSurface,
        readOnly,
        saveAnnotation,
        selectedTimestampId,
        showStrategyModal,
        skipBy,
        togglePlayback,
    ]);

    function selectDrawColor(color: string) {
        drawColorRef.current = color;
        setDrawColor(color);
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
        if (!hasVisualReviewSurface || readOnly) {
            return;
        }

        event.currentTarget.setPointerCapture(event.pointerId);
        const point = normalizedPoint(event);
        const selectedDrawColor = drawColorRef.current;

        if (tool === 'draw') {
            setActiveStroke([point]);

            if (isLive && isCoach && channelRef.current) {
                activeStrokeIdRef.current += 1;
                channelRef.current.whisper('drawing.start', {
                    strokeId: activeStrokeIdRef.current,
                    tool: 'draw',
                    point,
                    color: selectedDrawColor,
                    width: lineWidth,
                });
            }
        }

        if (tool === 'arrow') {
            setActiveArrowStroke([point]);

            if (isLive && isCoach && channelRef.current) {
                activeStrokeIdRef.current += 1;
                channelRef.current.whisper('drawing.start', {
                    strokeId: activeStrokeIdRef.current,
                    tool: 'arrow',
                    point,
                    color: selectedDrawColor,
                    width: lineWidth,
                });
            }
        }

        if (tool === 'laser') {
            activeStrokeIdRef.current += 1;
            const strokeId = activeStrokeIdRef.current;
            activeLaserStrokeIdRef.current = strokeId;
            activeStrokeIdRef.current = strokeId;

            setLaserStrokes((strokes) => [
                ...strokes,
                {
                    id: strokeId,
                    points: [point],
                    releasedAt: null,
                    width: lineWidth,
                    fadeDurationMs: laserFadeDurations[laserFadePreset],
                    color: selectedDrawColor,
                },
            ]);

            if (isLive && isCoach && channelRef.current) {
                channelRef.current.whisper('drawing.start', {
                    strokeId: activeStrokeIdRef.current,
                    tool: 'laser',
                    point,
                    color: selectedDrawColor,
                    width: lineWidth,
                });
            }
        }
    }

    function pointerMove(event: PointerEvent<HTMLCanvasElement>) {
        if (readOnly) {
            return;
        }

        const point = normalizedPoint(event);

        if (tool === 'draw' && activeStroke) {
            setActiveStroke([...activeStroke, point]);
        }

        if (tool === 'arrow' && activeArrowStroke) {
            setActiveArrowStroke([...activeArrowStroke, point]);
        }

        if (activeLaserStrokeIdRef.current !== null) {
            const strokeId = activeLaserStrokeIdRef.current;

            setLaserStrokes((strokes) =>
                strokes.map((stroke) =>
                    stroke.id === strokeId && stroke.releasedAt === null
                        ? { ...stroke, points: [...stroke.points, point] }
                        : stroke,
                ),
            );
        }

        if (isLive && isCoach && channelRef.current) {
            const now = event.timeStamp;

            // Throttled cursor broadcast (100ms)
            if (now - lastCursorBroadcastRef.current > 100) {
                lastCursorBroadcastRef.current = now;
                channelRef.current.whisper('cursor.moved', point);
            }

            // Throttled drawing delta broadcast (50ms)
            const isDrawing =
                (tool === 'draw' && activeStroke) ||
                (tool === 'arrow' && activeArrowStroke) ||
                activeLaserStrokeIdRef.current !== null;

            if (isDrawing && now - lastDrawBroadcastRef.current > 50) {
                lastDrawBroadcastRef.current = now;
                channelRef.current.whisper('drawing.update', {
                    strokeId: activeStrokeIdRef.current,
                    newPoints: [point],
                });
            }
        }
    }

    function pointerUp(event: PointerEvent<HTMLCanvasElement>) {
        if (readOnly) {
            return;
        }

        if (activeStroke && activeStroke.length > 1) {
            setDraftStrokes((strokes) => [...strokes, activeStroke]);
        }

        if (activeArrowStroke && activeArrowStroke.length > 1) {
            setDraftArrowStrokes((arrows) => [...arrows, activeArrowStroke]);
        }

        if (activeLaserStrokeIdRef.current !== null) {
            const releasedAt = event.timeStamp;
            const strokeId = activeLaserStrokeIdRef.current;

            setLaserStrokes((strokes) =>
                strokes.map((stroke) =>
                    stroke.id === strokeId && stroke.releasedAt === null
                        ? { ...stroke, releasedAt }
                        : stroke,
                ),
            );
            activeLaserStrokeIdRef.current = null;
        }

        if (isLive && isCoach && channelRef.current) {
            channelRef.current.whisper('drawing.end', {
                strokeId: activeStrokeIdRef.current,
            });
        }

        setActiveStroke(null);
        setActiveArrowStroke(null);
    }

    function pointerLeaveCanvas() {
        if (isLive && isCoach && channelRef.current) {
            channelRef.current.whisper('cursor.left', {});
        }
    }

    function startLive() {
        setLiveLoading(true);
        void fetch(`/vods/${vod.id}/live/start`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN':
                    (
                        document.querySelector(
                            'meta[name="csrf-token"]',
                        ) as HTMLMetaElement
                    )?.content ?? '',
            },
        }).then(() => {
            setIsLive(true);
            setLiveLoading(false);
        });
    }

    function endLive() {
        setLiveLoading(true);
        void fetch(`/vods/${vod.id}/live/end`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN':
                    (
                        document.querySelector(
                            'meta[name="csrf-token"]',
                        ) as HTMLMetaElement
                    )?.content ?? '',
            },
        }).then(() => {
            setIsLive(false);
            setLiveLoading(false);

            // Broadcast clear of remote drawing state
            if (channelRef.current) {
                channelRef.current.whisper('drawing.clear', {});
            }

            remoteStrokesRef.current.clear();
            setRemoteVersion((v) => v + 1);
            setRemoteCursor(null);
        });
    }

    function sendChat(event: FormEvent) {
        event.preventDefault();
        const msg = chatInput.trim();

        if (!msg) {
            return;
        }

        // Optimistically add own message
        setChatMessages((prev) => [
            ...prev,
            {
                id: `local-${Date.now()}`,
                userId: auth.user.id,
                userName: 'You',
                message: msg,
                sentAt: new Date().toISOString(),
            },
        ]);
        setChatInput('');

        void fetch(`/vods/${vod.id}/live/chat`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-CSRF-TOKEN':
                    (
                        document.querySelector(
                            'meta[name="csrf-token"]',
                        ) as HTMLMetaElement
                    )?.content ?? '',
            },
            body: JSON.stringify({ message: msg }),
        });
    }

    const toolButtons: { id: Tool; icon: React.ReactNode }[] = [
        { id: 'select', icon: <MousePointer2 className="size-[18px]" /> },
        { id: 'draw', icon: <Pencil className="size-[18px]" /> },
        { id: 'arrow', icon: <ArrowUpRight className="size-[18px]" /> },
        { id: 'laser', icon: <LaserPointerIcon className="size-[18px]" /> },
    ];

    return (
        <>
            <Head title={vod.title} />
            <div className="relative flex min-h-screen flex-col overflow-x-hidden bg-[#0c0b0f]">
                {/* Glow background */}
                <div
                    className="pointer-events-none absolute inset-0 z-0"
                    style={{
                        background:
                            'radial-gradient(78% 52% at 86% -10%, rgba(251,44,77,.20), transparent 60%), radial-gradient(60% 45% at 2% 110%, rgba(167,139,250,.07), transparent 60%)',
                    }}
                />

                {/* Top bar */}
                <div className="relative z-10 flex items-center gap-4 px-7 py-4">
                    <Link href="/vods" className="flex items-center gap-2.5">
                        <span className="flex size-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff5d75] to-[#fb2c4d] text-white shadow-lg shadow-[#fb2c4d]/45">
                            <Zap className="size-4" />
                        </span>
                        <span className="text-[15px] font-semibold text-[#f4f1f7]">
                            VOD<span className="text-[#fb2c4d]">Analyzer</span>
                        </span>
                    </Link>
                    <div className="ml-1.5 flex items-center gap-2 text-[13px] text-[#6f6a80]">
                        <Link
                            href="/vods"
                            className="transition-colors hover:text-[#f4f1f7]"
                        >
                            Library
                        </Link>{' '}
                        <ChevronRight className="size-3.5" />
                        <span className="font-medium text-[#f4f1f7]">
                            {vod.title}
                        </span>
                    </div>
                    <div className="ml-auto flex items-center gap-2">
                        {/* Live badge */}
                        {isLive && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-[rgba(251,44,77,0.16)] px-3 py-1 text-[12px] font-semibold text-[#fb2c4d]">
                                <span className="size-1.5 animate-pulse rounded-full bg-[#fb2c4d]" />
                                LIVE
                            </span>
                        )}
                        {/* Presence avatars */}
                        <div className="flex -space-x-2">
                            {presenceMembers.length > 0 ? (
                                presenceMembers.slice(0, 4).map((m, i) => (
                                    <span
                                        key={m.id}
                                        title={m.name}
                                        className="grid size-[30px] place-items-center rounded-full border-2 border-[#0c0b0f] bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white"
                                        style={{
                                            background:
                                                i === 1
                                                    ? 'linear-gradient(150deg, #9bd9ff, #3bb6f7)'
                                                    : i === 2
                                                      ? 'linear-gradient(150deg, #ffe0a3, #ffb13d)'
                                                      : i === 3
                                                        ? 'linear-gradient(150deg, #9bf0db, #2fd6a6)'
                                                        : undefined,
                                        }}
                                    >
                                        {m.name[0]}
                                    </span>
                                ))
                            ) : reviewMembers.length > 0 ? (
                                reviewMembers
                                    .slice(0, 4)
                                    .map(
                                        (
                                            m: { id: number; name: string },
                                            i: number,
                                        ) => (
                                            <span
                                                key={m.id}
                                                className="grid size-[30px] place-items-center rounded-full border-2 border-[#0c0b0f] bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white"
                                                style={{
                                                    background:
                                                        i === 1
                                                            ? 'linear-gradient(150deg, #9bd9ff, #3bb6f7)'
                                                            : i === 2
                                                              ? 'linear-gradient(150deg, #ffe0a3, #ffb13d)'
                                                              : i === 3
                                                                ? 'linear-gradient(150deg, #9bf0db, #2fd6a6)'
                                                                : undefined,
                                                }}
                                            >
                                                {m.name[0]}
                                            </span>
                                        ),
                                    )
                            ) : (
                                <span className="grid size-[30px] place-items-center rounded-full border-2 border-[#0c0b0f] bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                                    {(vod.player?.name ?? 'U')[0]}
                                </span>
                            )}
                            {(presenceMembers.length || reviewMembers.length) >
                                4 && (
                                <span className="grid size-[30px] place-items-center rounded-full border-2 border-[#0c0b0f] bg-[#221e2c] text-[11px] font-semibold text-[#a8a2b6]">
                                    +
                                    {(presenceMembers.length ||
                                        reviewMembers.length) - 4}
                                </span>
                            )}
                        </div>

                        {/* Coach: Go Live / End Live */}
                        {isCoach &&
                            (isLive ? (
                                <button
                                    type="button"
                                    onClick={endLive}
                                    disabled={liveLoading}
                                    className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(251,44,77,0.4)] bg-[rgba(251,44,77,0.14)] px-4 py-2 text-[13px] font-semibold text-[#fb2c4d] hover:bg-[rgba(251,44,77,0.22)] disabled:opacity-50"
                                >
                                    <Radio className="size-4" />
                                    End Live
                                </button>
                            ) : (
                                <button
                                    type="button"
                                    onClick={startLive}
                                    disabled={liveLoading}
                                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                >
                                    <Radio className="size-4" />
                                    Go Live
                                </button>
                            ))}

                        {/* Chat toggle (live only) */}
                        {isLive && (
                            <button
                                type="button"
                                onClick={() => setShowChat((v) => !v)}
                                className={cn(
                                    'relative inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-[13px] font-medium transition-colors',
                                    showChat
                                        ? 'border-transparent bg-[rgba(255,255,255,0.1)] text-[#f4f1f7]'
                                        : 'border-white/[0.08] bg-[rgba(255,255,255,0.03)] text-[#f4f1f7] hover:bg-[rgba(255,255,255,0.06)]',
                                )}
                            >
                                <MessageCircle className="size-4" />
                                Chat
                                {chatMessages.length > 0 && !showChat && (
                                    <span className="absolute -top-1 -right-1 flex size-4 items-center justify-center rounded-full bg-[#fb2c4d] text-[9px] font-bold text-white">
                                        {chatMessages.length > 9
                                            ? '9+'
                                            : chatMessages.length}
                                    </span>
                                )}
                            </button>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                const data = {
                                    vod: {
                                        id: vod.id,
                                        title: vod.title,
                                        duration_seconds: vod.duration_seconds,
                                    },
                                    timestamps: timestamps.map((ts) => ({
                                        label: ts.label,
                                        notes: ts.notes,
                                        time_seconds: ts.time_seconds,
                                        tags: ts.tags,
                                        annotations: ts.annotations.map(
                                            (a) => ({
                                                type: a.type,
                                                frame_time_seconds:
                                                    a.frame_time_seconds,
                                                payload: a.payload,
                                            }),
                                        ),
                                    })),
                                    exported_at: new Date().toISOString(),
                                };
                                const blob = new Blob(
                                    [JSON.stringify(data, null, 2)],
                                    { type: 'application/json' },
                                );
                                const url = URL.createObjectURL(blob);
                                const a = document.createElement('a');
                                a.href = url;
                                a.download = `${vod.title.replace(/[^\w\s-]/g, '').trim() || 'vod'}-review.json`;
                                document.body.appendChild(a);
                                a.click();
                                document.body.removeChild(a);
                                URL.revokeObjectURL(url);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-[rgba(255,255,255,0.03)] px-4 py-2 text-[13px] font-medium text-[#f4f1f7] hover:bg-[rgba(255,255,255,0.06)]"
                        >
                            <Download className="size-4" />
                            Export
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                const el =
                                    document.getElementById('compose-input');
                                el?.focus();
                            }}
                            className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d]"
                        >
                            <Plus className="size-4" />
                            Add note
                        </button>
                    </div>
                </div>

                {/* Student: live session join banner */}
                {!isCoach && isLive && (
                    <div className="relative z-10 mx-7 mb-2 flex items-center gap-3 rounded-xl border border-[rgba(251,44,77,0.32)] bg-[rgba(251,44,77,0.10)] px-4 py-3">
                        <span className="size-2 animate-pulse rounded-full bg-[#fb2c4d]" />
                        <span className="text-[13px] font-medium text-[#fb2c4d]">
                            Live review in progress — your coach is controlling
                            playback
                        </span>
                    </div>
                )}

                {/* Main body */}
                <div className="relative z-[1] flex flex-1 flex-col px-7 pb-6">
                    <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                        Review Session · {timestamps.length} notes
                    </span>
                    <h1 className="mt-2 font-display text-[34px] leading-tight font-bold whitespace-nowrap text-[#f4f1f7]">
                        {vod.title}
                    </h1>
                    <div className="mt-3.5 flex flex-wrap items-center gap-3.5">
                        <span className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[rgba(255,255,255,0.03)] py-1 pr-3.5 pl-1 text-[13px] font-medium text-[#f4f1f7]">
                            <span className="grid size-6 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                                {(vod.player?.name ?? 'U')[0]}
                            </span>
                            {vod.player?.name ?? 'Unassigned'}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-[#a8a2b6]">
                            {vod.source_type.includes('youtube') ? (
                                <Youtube className="size-4" />
                            ) : (
                                <Play className="size-4" />
                            )}
                            {vod.source_type.replace('_', ' ')}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-[#a8a2b6]">
                            <Timer className="size-4" />
                            {formatTime(duration)}
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[13px] text-[#a8a2b6]">
                            <span
                                className="size-1.5 rounded-full"
                                style={{
                                    background:
                                        vod.status === 'ready'
                                            ? '#2fd6a6'
                                            : '#ffb13d',
                                }}
                            />
                            {vod.status === 'ready' ? 'Ready' : vod.status}
                        </span>
                    </div>

                    {/* Video + sidebar grid — both start at the same top edge */}
                    <div className="mt-5 grid grid-cols-[minmax(0,1fr)_400px] gap-6">
                        {/* Left: video area */}
                        <div className="flex min-w-0 flex-col">
                            {/* Video screen */}
                            <div
                                ref={reviewSurfaceRef}
                                className="fullscreen:flex fullscreen:h-screen fullscreen:w-screen fullscreen:flex-col fullscreen:rounded-none fullscreen:border-0 fullscreen:bg-black relative overflow-hidden rounded-[22px] border border-white/[0.08]"
                                style={{
                                    boxShadow:
                                        '0 0 0 1px rgba(251,44,77,.10), 0 30px 80px -20px rgba(251,44,77,.32), 0 20px 50px rgba(0,0,0,.6)',
                                }}
                            >
                                <div
                                    className={cn(
                                        'group flex w-full items-center justify-center overflow-hidden bg-black',
                                        isFullscreen
                                            ? 'absolute inset-0'
                                            : 'relative aspect-video',
                                    )}
                                >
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
                                            {/* Remote drawing canvas (students see coach's live drawing) */}
                                            {!isCoach && (
                                                <canvas
                                                    ref={remoteCanvasRef}
                                                    className="pointer-events-none absolute inset-0 z-[9] size-full"
                                                />
                                            )}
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
                                                onPointerLeave={
                                                    pointerLeaveCanvas
                                                }
                                            />
                                        </>
                                    ) : vod.embed_url ? (
                                        <>
                                            <div
                                                ref={youtubeMountRef}
                                                className="h-full w-full [&_iframe]:h-full [&_iframe]:w-full"
                                            />
                                            {!isCoach && (
                                                <canvas
                                                    ref={remoteCanvasRef}
                                                    className="pointer-events-none absolute inset-0 z-[9] size-full"
                                                />
                                            )}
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
                                                onPointerLeave={
                                                    pointerLeaveCanvas
                                                }
                                            />
                                        </>
                                    ) : (
                                        <div className="text-center text-sm text-[#a8a2b6]">
                                            This VOD is {vod.status}. Downloaded
                                            media will appear here when import
                                            finishes.
                                        </div>
                                    )}

                                    {/* Remote cursor overlay (students only) */}
                                    {!isCoach && remoteCursor && (
                                        <div
                                            className="pointer-events-none absolute z-20 flex items-center gap-1"
                                            style={{
                                                left: `${remoteCursor.x * 100}%`,
                                                top: `${remoteCursor.y * 100}%`,
                                                transform:
                                                    'translate(-2px, -2px)',
                                            }}
                                        >
                                            <svg
                                                width="16"
                                                height="16"
                                                viewBox="0 0 16 16"
                                                fill="none"
                                            >
                                                <path
                                                    d="M2 2L7 14L9.5 9.5L14 7L2 2Z"
                                                    fill="#fb2c4d"
                                                    stroke="#fff"
                                                    strokeWidth="1"
                                                />
                                            </svg>
                                            <span className="rounded bg-[#fb2c4d] px-1.5 py-0.5 text-[10px] font-semibold text-white shadow">
                                                Coach
                                            </span>
                                        </div>
                                    )}

                                    {/* Floating tool pill */}
                                    {!readOnly && hasVisualReviewSurface && (
                                        <div
                                            className={cn(
                                                'absolute left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-white/[0.12] bg-[rgba(18,14,20,.74)] px-1.5 py-1.5 shadow-[0_18px_50px_rgba(0,0,0,.5)] backdrop-blur-md',
                                                isFullscreen
                                                    ? 'bottom-28'
                                                    : 'bottom-4',
                                            )}
                                        >
                                            {toolButtons.map((t) => (
                                                <button
                                                    key={t.id}
                                                    type="button"
                                                    onClick={() =>
                                                        setTool(t.id)
                                                    }
                                                    className={cn(
                                                        'grid size-9 place-items-center rounded-[10px] transition-colors',
                                                        tool === t.id
                                                            ? 'bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                                            : 'text-white/70 hover:bg-white/[0.08] hover:text-white',
                                                    )}
                                                >
                                                    {t.icon}
                                                </button>
                                            ))}
                                            <div className="mx-1 h-[22px] w-px bg-white/[0.14]" />
                                            {colors.map((c) => (
                                                <button
                                                    key={c}
                                                    type="button"
                                                    onClick={() =>
                                                        selectDrawColor(c)
                                                    }
                                                    className="size-[17px] rounded-[5px] border border-white/[0.18]"
                                                    style={{
                                                        background: c,
                                                        boxShadow:
                                                            drawColor === c
                                                                ? '0 0 0 2px #fff'
                                                                : 'none',
                                                    }}
                                                />
                                            ))}
                                            <div className="mx-1 h-[22px] w-px bg-white/[0.14]" />
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    setDraftStrokes([]);
                                                    setDraftArrowStrokes([]);
                                                    setActiveStroke(null);
                                                    setActiveArrowStroke(null);
                                                    setLaserStrokes([]);

                                                    if (
                                                        isLive &&
                                                        isCoach &&
                                                        channelRef.current
                                                    ) {
                                                        channelRef.current.whisper(
                                                            'drawing.clear',
                                                            {},
                                                        );
                                                        remoteStrokesRef.current.clear();
                                                        setRemoteVersion(
                                                            (v) => v + 1,
                                                        );
                                                    }
                                                }}
                                                className="grid size-9 place-items-center rounded-[10px] text-white/70 hover:bg-white/[0.08] hover:text-white"
                                            >
                                                <Trash2 className="size-[18px]" />
                                            </button>
                                        </div>
                                    )}

                                    {/* Fullscreen side toolbar */}
                                    {!readOnly &&
                                        isFullscreen &&
                                        hasVisualReviewSurface && (
                                            <div className="absolute top-4 left-4 z-20 flex max-h-[calc(100vh-120px)] flex-col overflow-y-auto rounded-xl border border-white/[0.08] bg-[rgba(12,8,12,.75)] shadow-lg backdrop-blur-md">
                                                {lineWidths.map((w) => (
                                                    <button
                                                        key={w}
                                                        type="button"
                                                        onClick={() =>
                                                            setLineWidth(w)
                                                        }
                                                        className={cn(
                                                            'flex size-10 items-center justify-center text-xs text-white/70 hover:bg-white/[0.08]',
                                                            lineWidth === w &&
                                                                'bg-[#fb2c4d] text-white hover:bg-[#fb2c4d]',
                                                        )}
                                                    >
                                                        {w}
                                                    </button>
                                                ))}
                                                <div className="h-px bg-white/[0.08]" />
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
                                                        onClick={() =>
                                                            setLaserFadePreset(
                                                                preset,
                                                            )
                                                        }
                                                        className={cn(
                                                            'flex h-9 w-10 items-center justify-center text-[10px] text-white/70 uppercase hover:bg-white/[0.08]',
                                                            laserFadePreset ===
                                                                preset &&
                                                                'bg-[#fb2c4d] text-white hover:bg-[#fb2c4d]',
                                                        )}
                                                    >
                                                        {preset[0]}
                                                    </button>
                                                ))}
                                            </div>
                                        )}

                                    {/* Timecode overlay */}
                                    {hasVisualReviewSurface && (
                                        <span className="absolute top-4 left-4 z-10 rounded-full border border-white/[0.08] bg-[rgba(12,8,12,.55)] px-2.5 py-1 font-mono text-[11px] tracking-wide text-white backdrop-blur-md">
                                            {formatTime(currentTime)}
                                        </span>
                                    )}
                                </div>

                                {/* Player controls bar */}
                                {hasVisualReviewSurface && (
                                    <div
                                        className={cn(
                                            'bg-[#0c0b0f] px-4',
                                            isFullscreen
                                                ? 'absolute inset-x-0 bottom-0 z-10 border-0 bg-gradient-to-t from-[rgba(8,6,10,0.88)] pt-10 pb-4'
                                                : 'border-t border-white/[0.08] py-3',
                                        )}
                                    >
                                        {/* Scrubber */}
                                        <div
                                            className="relative mb-2.5 flex h-3.5 cursor-pointer items-center"
                                            onClick={(e) => {
                                                const rect =
                                                    e.currentTarget.getBoundingClientRect();
                                                const x = e.clientX - rect.left;
                                                const pct = Math.max(
                                                    0,
                                                    Math.min(1, x / rect.width),
                                                );
                                                seek(pct * duration);
                                            }}
                                        >
                                            <div className="absolute inset-x-0 h-1 rounded-full bg-white/[0.16]" />
                                            <div
                                                className="pointer-events-none absolute h-1 rounded-full"
                                                style={{
                                                    width: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
                                                    background:
                                                        'linear-gradient(90deg, #e11d48, #fb2c4d)',
                                                }}
                                            />
                                            {timestamps.map((ts) => (
                                                <button
                                                    key={ts.id}
                                                    type="button"
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedTimestampId(
                                                            ts.id,
                                                        );
                                                        seek(ts.time_seconds);
                                                    }}
                                                    className="absolute top-1/2 size-[9px] -translate-y-1/2 rounded-full border-2 border-[rgba(10,8,12,.6)]"
                                                    style={{
                                                        left: `${duration > 0 ? (ts.time_seconds / duration) * 100 : 0}%`,
                                                        transform:
                                                            'translate(-50%, -50%)',
                                                        background: categoryDot(
                                                            ts.tags,
                                                        ),
                                                    }}
                                                    title={ts.label}
                                                />
                                            ))}
                                            <div
                                                className="pointer-events-none absolute size-[13px] -translate-x-1/2 rounded-full bg-white"
                                                style={{
                                                    left: `${duration > 0 ? (currentTime / duration) * 100 : 0}%`,
                                                    boxShadow:
                                                        '0 0 0 4px rgba(251,44,77,.4)',
                                                }}
                                            />
                                        </div>

                                        <div className="flex items-center gap-3.5">
                                            <button
                                                type="button"
                                                onClick={() => skipBy(-10)}
                                                className="grid size-[34px] place-items-center rounded-[10px] text-white hover:bg-white/10"
                                            >
                                                <SkipBack className="size-4" />
                                            </button>
                                            <button
                                                type="button"
                                                onClick={togglePlayback}
                                                className="grid size-[34px] place-items-center rounded-[10px] bg-white text-[#0a0810]"
                                            >
                                                {isPlaying ? (
                                                    <Pause className="size-4" />
                                                ) : (
                                                    <Play className="size-4" />
                                                )}
                                            </button>
                                            <button
                                                type="button"
                                                onClick={() => skipBy(10)}
                                                className="grid size-[34px] place-items-center rounded-[10px] text-white hover:bg-white/10"
                                            >
                                                <SkipForward className="size-4" />
                                            </button>
                                            <span className="font-mono text-[13px] text-white">
                                                {formatTime(currentTime)}{' '}
                                                <span className="text-white/50">
                                                    / {formatTime(duration)}
                                                </span>
                                            </span>
                                            <div className="ml-auto flex items-center gap-1">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setIsMuted((m) => !m)
                                                    }
                                                    className="grid size-[34px] place-items-center rounded-[10px] text-white hover:bg-white/10"
                                                >
                                                    {isMuted || volume === 0 ? (
                                                        <VolumeX className="size-4" />
                                                    ) : (
                                                        <Volume2 className="size-4" />
                                                    )}
                                                </button>
                                                <input
                                                    type="range"
                                                    min={0}
                                                    max={1}
                                                    step={0.01}
                                                    value={isMuted ? 0 : volume}
                                                    onChange={(e) => {
                                                        const v = Number(
                                                            e.target.value,
                                                        );
                                                        setVolume(v);

                                                        if (v > 0 && isMuted) {
                                                            setIsMuted(false);
                                                        }
                                                    }}
                                                    className="w-20 cursor-pointer accent-[#fb2c4d]"
                                                    aria-label="Volume"
                                                />
                                                {(
                                                    [0.5, 1, 1.5, 2] as const
                                                ).map((r) => (
                                                    <button
                                                        key={r}
                                                        type="button"
                                                        onClick={() =>
                                                            setPlaybackRate(r)
                                                        }
                                                        className={cn(
                                                            'rounded-md px-2 py-1 font-mono text-[11px] text-white/65',
                                                            playbackRate ===
                                                                r &&
                                                                'bg-white/[0.16] text-white',
                                                        )}
                                                    >
                                                        {r}×
                                                    </button>
                                                ))}
                                                <span
                                                    className="inline-flex h-[30px] items-center rounded-md border border-white/[0.08] bg-[#17141d] px-2 font-mono text-[11px] text-white/55"
                                                    title={
                                                        vod.external_id
                                                            ? 'YouTube embeds control quality automatically'
                                                            : 'Local VODs use source quality'
                                                    }
                                                    aria-label="Video quality"
                                                >
                                                    {vod.external_id
                                                        ? 'Auto'
                                                        : 'Source'}
                                                </span>
                                                {!readOnly && (
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setShowStrategyModal(
                                                                true,
                                                            )
                                                        }
                                                        className="ml-1 grid size-[34px] place-items-center rounded-[10px] text-white hover:bg-white/10"
                                                    >
                                                        <MapIcon className="size-4" />
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={toggleFullscreen}
                                                    className="grid size-[34px] place-items-center rounded-[10px] text-white hover:bg-white/10"
                                                >
                                                    <Expand className="size-4" />
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {/* Inline toolbar */}
                            {!isFullscreen && (
                                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-2xl border border-white/[0.08] bg-[#15131b] p-3">
                                    {toolButtons.map((t) => (
                                        <button
                                            key={t.id}
                                            type="button"
                                            onClick={() => setTool(t.id)}
                                            disabled={!hasVisualReviewSurface}
                                            className={cn(
                                                'inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[13px] font-medium transition-colors',
                                                tool === t.id
                                                    ? 'border-transparent bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                                    : 'border-white/[0.08] text-[#a8a2b6] hover:text-[#f4f1f7]',
                                                !hasVisualReviewSurface &&
                                                    'cursor-not-allowed opacity-50',
                                            )}
                                        >
                                            {t.icon}
                                            {t.id.charAt(0).toUpperCase() +
                                                t.id.slice(1)}
                                        </button>
                                    ))}
                                    <div className="flex gap-1">
                                        {colors.map((c) => (
                                            <button
                                                key={c}
                                                type="button"
                                                onClick={() =>
                                                    selectDrawColor(c)
                                                }
                                                className={cn(
                                                    'size-7 rounded-md border border-white/[0.08]',
                                                    drawColor === c &&
                                                        'ring-2 ring-[#fb2c4d]',
                                                )}
                                                style={{ background: c }}
                                            />
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] px-1 py-1">
                                        {lineWidths.map((w) => (
                                            <button
                                                key={w}
                                                type="button"
                                                onClick={() => setLineWidth(w)}
                                                className={cn(
                                                    'flex h-7 w-8 items-center justify-center rounded-md text-xs text-[#a8a2b6] hover:bg-white/[0.08]',
                                                    lineWidth === w &&
                                                        'bg-[#fb2c4d] text-white',
                                                )}
                                            >
                                                {w}
                                            </button>
                                        ))}
                                    </div>
                                    <div className="flex items-center gap-1 rounded-lg border border-white/[0.08] px-1 py-1">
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
                                                onClick={() =>
                                                    setLaserFadePreset(preset)
                                                }
                                                className={cn(
                                                    'h-7 rounded-md px-2 text-xs text-[#a8a2b6] capitalize hover:bg-white/[0.08]',
                                                    laserFadePreset ===
                                                        preset &&
                                                        'bg-[#fb2c4d] text-white',
                                                )}
                                            >
                                                {preset}
                                            </button>
                                        ))}
                                    </div>
                                    <button
                                        type="button"
                                        disabled={
                                            !draftStrokes.length &&
                                            !draftArrowStrokes.length
                                        }
                                        onClick={() => {
                                            setDraftStrokes([]);
                                            setDraftArrowStrokes([]);

                                            if (
                                                isLive &&
                                                isCoach &&
                                                channelRef.current
                                            ) {
                                                channelRef.current.whisper(
                                                    'drawing.clear',
                                                    {},
                                                );
                                            }
                                        }}
                                        className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-[13px] font-medium text-[#a8a2b6] hover:text-[#f4f1f7] disabled:opacity-50"
                                    >
                                        <Eraser className="size-4" />
                                        Clear draft
                                    </button>
                                    {!readOnly && (
                                        <button
                                            type="button"
                                            disabled={
                                                !selectedTimestampId ||
                                                (!draftStrokes.length &&
                                                    !draftArrowStrokes.length)
                                            }
                                            onClick={saveAnnotation}
                                            className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-3 py-1.5 text-[13px] font-medium text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                        >
                                            <Save className="size-4" />
                                            Save annotation
                                        </button>
                                    )}
                                    {!readOnly && selectedTimestampId && (
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setShowStrategyModal(true)
                                            }
                                            className="inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] px-3 py-1.5 text-[13px] font-medium text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                                        >
                                            <MapIcon className="size-4" />
                                            Strategy
                                        </button>
                                    )}
                                    {!hasFrameAccurateMedia &&
                                        hasVisualReviewSurface && (
                                            <p className="text-[13px] text-[#a8a2b6]">
                                                YouTube embed overlays are
                                                visual review marks. Download
                                                the VOD for frame-accurate saved
                                                annotations.
                                            </p>
                                        )}
                                    {!hasVisualReviewSurface && (
                                        <p className="text-[13px] text-[#a8a2b6]">
                                            Drawing and laser tools are
                                            available after the VOD is ready.
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Right: conversation sidebar */}
                        <div className="sticky top-14 flex h-full flex-col overflow-hidden rounded-[20px] border border-white/[0.08] bg-[#15131b]">
                            <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-5 py-4">
                                <MessageSquare className="size-[17px] text-[#fb2c4d]" />
                                <span className="text-base font-semibold text-[#f4f1f7]">
                                    Conversation
                                </span>
                                {readOnly && (
                                    <span className="inline-flex items-center gap-1 rounded-full border border-white/[0.08] bg-[rgba(255,255,255,0.03)] px-2 py-0.5 text-[11px] font-medium text-[#a8a2b6]">
                                        <Eye className="size-3" />
                                        View-only
                                    </span>
                                )}
                                <span className="ml-auto rounded-full bg-[rgba(251,44,77,0.14)] px-2 py-0.5 font-mono text-[11px] text-[#fb2c4d]">
                                    {timestamps.length}
                                </span>
                            </div>

                            {isCoach && students.length > 0 && (
                                <div className="border-b border-white/[0.08] px-5 py-3">
                                    <button
                                        type="button"
                                        onClick={() =>
                                            setShowSharePanel(!showSharePanel)
                                        }
                                        className="flex w-full items-center gap-2 text-[12.5px] font-medium text-[#a8a2b6] hover:text-[#f4f1f7]"
                                    >
                                        <Users className="size-4" />
                                        Shared with{' '}
                                        {vod.shared_with?.length ?? 0} student
                                        {vod.shared_with?.length === 1
                                            ? ''
                                            : 's'}
                                        <ChevronRight
                                            className={cn(
                                                'ml-auto size-4 transition-transform',
                                                showSharePanel && 'rotate-90',
                                            )}
                                        />
                                    </button>
                                    {showSharePanel && (
                                        <form
                                            onSubmit={(e) => {
                                                e.preventDefault();
                                                shareForm.transform(() => ({
                                                    student_ids:
                                                        Array.from(
                                                            selectedStudentIds,
                                                        ),
                                                }));
                                                shareForm.post(
                                                    `/vods/${vod.id}/share`,
                                                    {
                                                        preserveScroll: true,
                                                        onSuccess: () => {
                                                            setShowSharePanel(
                                                                false,
                                                            );
                                                        },
                                                    },
                                                );
                                            }}
                                            className="mt-2.5 space-y-1.5"
                                        >
                                            {students.map((s) => (
                                                <label
                                                    key={s.id}
                                                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-[12.5px] text-[#a8a2b6] hover:bg-white/[0.04]"
                                                >
                                                    <input
                                                        type="checkbox"
                                                        checked={selectedStudentIds.has(
                                                            s.id,
                                                        )}
                                                        onChange={(e) => {
                                                            setSelectedStudentIds(
                                                                (prev) => {
                                                                    const next =
                                                                        new Set(
                                                                            prev,
                                                                        );

                                                                    if (
                                                                        e.target
                                                                            .checked
                                                                    ) {
                                                                        next.add(
                                                                            s.id,
                                                                        );
                                                                    } else {
                                                                        next.delete(
                                                                            s.id,
                                                                        );
                                                                    }

                                                                    return next;
                                                                },
                                                            );
                                                        }}
                                                        className="size-3.5 rounded border-white/[0.12] bg-[#0c0b0f] text-[#fb2c4d] accent-[#fb2c4d]"
                                                    />
                                                    <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[10px] font-semibold text-white">
                                                        {s.name[0]}
                                                    </span>
                                                    {s.name}
                                                </label>
                                            ))}
                                            <button
                                                type="submit"
                                                disabled={shareForm.processing}
                                                className="mt-1 w-full rounded-lg bg-gradient-to-br from-[#ff4d68] to-[#e11d48] py-1.5 text-[12px] font-semibold text-white hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                            >
                                                {shareForm.processing
                                                    ? 'Saving...'
                                                    : 'Save sharing'}
                                            </button>
                                        </form>
                                    )}
                                </div>
                            )}

                            <div className="flex-1 overflow-auto px-5 py-2">
                                {timestamps.map((ts) => {
                                    const isSelected =
                                        selectedTimestampId === ts.id;
                                    const dot = categoryDot(ts.tags);

                                    return (
                                        <button
                                            key={ts.id}
                                            type="button"
                                            onClick={() => {
                                                setSelectedTimestampId(ts.id);
                                                seek(ts.time_seconds);
                                            }}
                                            className={cn(
                                                'flex w-full gap-3 border-b border-white/[0.08] py-4 text-left transition last:border-b-0',
                                                isSelected && 'opacity-100',
                                            )}
                                        >
                                            <span
                                                className="grid size-8 shrink-0 place-items-center rounded-full text-[12px] font-semibold text-white"
                                                style={{
                                                    background:
                                                        'linear-gradient(150deg, #ff8094, #fb2c4d)',
                                                }}
                                            >
                                                {(vod.player?.name ?? 'U')[0]}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="flex items-center gap-2">
                                                    <span className="text-[13.5px] font-semibold whitespace-nowrap text-[#f4f1f7]">
                                                        {vod.player?.name ??
                                                            'Unassigned'}
                                                    </span>
                                                    <span className="shrink-0 rounded-full bg-[rgba(251,44,77,0.14)] px-2 py-0.5 font-mono text-[11px] text-[#fb2c4d]">
                                                        {formatTime(
                                                            ts.time_seconds,
                                                        )}
                                                    </span>
                                                </div>
                                                <div className="mt-2 text-[13.5px] leading-relaxed text-[#dcd9e6]">
                                                    {ts.label}
                                                    {ts.notes && (
                                                        <span className="mt-1 block text-[#a8a2b6]">
                                                            {ts.notes}
                                                        </span>
                                                    )}
                                                </div>
                                                {ts.annotations.length > 0 && (
                                                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                                                        {ts.annotations.some(
                                                            (a) =>
                                                                a.type ===
                                                                'strategy',
                                                        ) && (
                                                            <button
                                                                type="button"
                                                                onClick={(
                                                                    e,
                                                                ) => {
                                                                    e.stopPropagation();
                                                                    setSelectedTimestampId(
                                                                        ts.id,
                                                                    );
                                                                    setShowStrategyModal(
                                                                        true,
                                                                    );
                                                                }}
                                                                className="inline-flex items-center gap-1.5 rounded-lg border border-[rgba(59,182,247,0.32)] bg-[rgba(59,182,247,0.14)] px-2.5 py-1.5 text-[11px] text-[#3bb6f7] hover:bg-[rgba(59,182,247,0.22)]"
                                                            >
                                                                <MapIcon className="size-3" />
                                                                Strategy
                                                            </button>
                                                        )}
                                                        {ts.annotations.some(
                                                            (a) =>
                                                                a.type !==
                                                                'strategy',
                                                        ) && (
                                                            <div className="inline-flex items-center gap-2 rounded-lg border border-[rgba(251,44,77,0.32)] bg-[rgba(251,44,77,0.14)] px-2.5 py-1.5 text-[11px] text-[#fb2c4d]">
                                                                <Pencil className="size-3" />
                                                                {
                                                                    ts.annotations.filter(
                                                                        (a) =>
                                                                            a.type !==
                                                                            'strategy',
                                                                    ).length
                                                                }{' '}
                                                                {ts.annotations.filter(
                                                                    (a) =>
                                                                        a.type !==
                                                                        'strategy',
                                                                ).length === 1
                                                                    ? 'drawing'
                                                                    : 'drawings'}
                                                            </div>
                                                        )}
                                                    </div>
                                                )}
                                                <div className="mt-2.5 flex items-center gap-3.5">
                                                    <span className="inline-flex items-center gap-1.5 text-[11px] text-[#a8a2b6]">
                                                        <span
                                                            className="size-[7px] rounded-full"
                                                            style={{
                                                                background: dot,
                                                            }}
                                                        />
                                                        {categoryLabel(ts.tags)}
                                                    </span>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Compose */}
                            {readOnly ? (
                                <div className="flex items-center justify-center gap-2 border-t border-white/[0.08] bg-[#1c1925] px-4 py-4 text-[12.5px] text-[#6f6a80]">
                                    <Eye className="size-4 text-[#a8a2b6]" />
                                    View-only mode — only{' '}
                                    {vod.user?.name ?? 'the coach'} can add
                                    timestamps
                                </div>
                            ) : (
                                <form
                                    onSubmit={submitTimestamp}
                                    className="flex items-center gap-2.5 border-t border-white/[0.08] bg-[#1c1925] px-4 py-3"
                                >
                                    <span className="shrink-0 rounded-[10px] bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-2.5 py-1.5 font-mono text-[12px] font-semibold text-white">
                                        {formatTime(currentTime)}
                                    </span>
                                    <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                                        <input
                                            id="compose-input"
                                            type="text"
                                            placeholder="Label…"
                                            value={timestampForm.data.label}
                                            onChange={(e) =>
                                                timestampForm.setData(
                                                    'label',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-8 rounded-lg border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Notes (optional)…"
                                            value={timestampForm.data.notes}
                                            onChange={(e) =>
                                                timestampForm.setData(
                                                    'notes',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-8 rounded-lg border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                        />
                                        <input
                                            type="text"
                                            placeholder="Tags: macro, lane, fight…"
                                            value={timestampForm.data.tags}
                                            onChange={(e) =>
                                                timestampForm.setData(
                                                    'tags',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-8 rounded-lg border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                        />
                                    </div>
                                    <button
                                        type="submit"
                                        disabled={timestampForm.processing}
                                        className="grid size-9 shrink-0 place-items-center rounded-[10px] bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                    >
                                        <Plus className="size-4" />
                                    </button>
                                </form>
                            )}
                        </div>
                    </div>
                </div>
            </div>

            {/* Chat panel — slide-in from right, over the sidebar */}
            {isLive && showChat && (
                <div className="fixed top-0 right-0 z-50 flex h-screen w-[340px] flex-col border-l border-white/[0.08] bg-[#0f0d14] shadow-2xl">
                    <div className="flex items-center gap-2.5 border-b border-white/[0.08] px-5 py-4">
                        <MessageCircle className="size-[17px] text-[#fb2c4d]" />
                        <span className="text-base font-semibold text-[#f4f1f7]">
                            Live Chat
                        </span>
                        <span className="size-1.5 animate-pulse rounded-full bg-[#fb2c4d]" />
                        <button
                            type="button"
                            onClick={() => setShowChat(false)}
                            className="ml-auto grid size-8 place-items-center rounded-lg text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                        >
                            <X className="size-4" />
                        </button>
                    </div>

                    <div className="flex-1 space-y-3 overflow-auto px-4 py-3">
                        {chatMessages.length === 0 ? (
                            <p className="py-8 text-center text-[13px] text-[#6f6a80]">
                                No messages yet. Say something!
                            </p>
                        ) : (
                            chatMessages.map((msg) => (
                                <div
                                    key={msg.id}
                                    className={cn(
                                        'flex flex-col gap-0.5',
                                        msg.userId === auth.user.id &&
                                            'items-end',
                                    )}
                                >
                                    <span className="text-[11px] text-[#6f6a80]">
                                        {msg.userName}
                                    </span>
                                    <span
                                        className={cn(
                                            'max-w-[260px] rounded-[14px] px-3.5 py-2 text-[13px] leading-relaxed',
                                            msg.userId === auth.user.id
                                                ? 'rounded-tr-sm bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                                : 'rounded-tl-sm bg-[#1c1925] text-[#dcd9e6]',
                                        )}
                                    >
                                        {msg.message}
                                    </span>
                                </div>
                            ))
                        )}
                        <div ref={chatEndRef} />
                    </div>

                    <form
                        onSubmit={sendChat}
                        className="flex items-center gap-2 border-t border-white/[0.08] bg-[#1c1925] px-4 py-3"
                    >
                        <input
                            type="text"
                            placeholder="Send a message…"
                            value={chatInput}
                            onChange={(e) => setChatInput(e.target.value)}
                            maxLength={500}
                            className="h-9 flex-1 rounded-lg border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                        />
                        <button
                            type="submit"
                            disabled={!chatInput.trim()}
                            className="grid size-9 place-items-center rounded-lg bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white disabled:opacity-40"
                        >
                            <Send className="size-4" />
                        </button>
                    </form>
                </div>
            )}

            <StrategyModal
                open={showStrategyModal}
                onClose={() => setShowStrategyModal(false)}
                vodId={vod.id}
                game={vod.game}
                gameAssets={gameAssets}
                timestampId={selectedTimestampId}
                currentTime={currentTime}
                existingAnnotationId={
                    selectedTimestamp?.annotations.find(
                        (a) => a.type === 'strategy',
                    )?.id ?? null
                }
                initialPayload={
                    (selectedTimestamp?.annotations.find(
                        (annotation) => annotation.type === 'strategy',
                    )?.payload as unknown as
                        | StrategyModalPayload
                        | undefined) ?? null
                }
                leagueMapImageUrl={strategyMapImageUrl}
                readOnly={readOnly}
            />
        </>
    );
}

function formatTime(seconds: number) {
    const safeSeconds = Number.isFinite(seconds) ? seconds : 0;
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = Math.floor(safeSeconds % 60);

    return `${minutes}:${String(remainder).padStart(2, '0')}`;
}
