import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    Download,
    FileVideo,
    Play,
    Plus,
    Search,
    Trash2,
    Youtube,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { gameLabels, getGameLabel, supportedGames } from '@/lib/games';
import type { Player, ReviewSession, VodSummary } from '@/types';
import type { SupportedGame } from '@/types';

type Props = {
    players: Player[];
    sessions: ReviewSession[];
    vods: VodSummary[];
    latestLeagueVersion?: string | null;
};

const sourceIcons: Record<string, React.ReactNode> = {
    local: <FileVideo className="size-3.5" />,
    youtube_embed: <Youtube className="size-3.5" />,
    youtube_download: <Download className="size-3.5" />,
};

const sourceAccents: Record<string, string> = {
    local: '47,214,166',
    youtube_embed: '59,182,247',
    youtube_download: '255,177,61',
};

const filters = ['All', 'Ready', 'Processing', 'YouTube', 'Uploads'];

export default function VodIndex({
    players,
    sessions,
    vods,
    latestLeagueVersion,
}: Props) {
    const [query, setQuery] = useState('');
    const [activeFilter, setActiveFilter] = useState('All');
    const [gameFilter, setGameFilter] = useState<'all' | SupportedGame>('all');
    const [deleteTarget, setDeleteTarget] = useState<VodSummary | null>(null);
    const form = useForm<{
        title: string;
        source_type: 'local' | 'youtube_embed' | 'youtube_download';
        game: SupportedGame;
        player_id: string;
        player_name: string;
        review_session_id: string;
        youtube_url: string;
        video: File | null;
    }>({
        title: '',
        source_type: 'local',
        game: 'league_of_legends',
        player_id: '',
        player_name: '',
        review_session_id: '',
        youtube_url: '',
        video: null,
    });
    const deleteForm = useForm({});

    useEffect(() => {
        const hasPendingMetadata = vods.some(
            (vod) =>
                vod.status === 'pending' ||
                vod.status === 'processing' ||
                (vod.source_type === 'youtube_download' &&
                    vod.status === 'ready' &&
                    !vod.duration_seconds),
        );

        if (!hasPendingMetadata) {
            return;
        }

        const interval = window.setInterval(() => {
            router.reload({
                only: ['vods'],
            });
        }, 5000);

        return () => window.clearInterval(interval);
    }, [vods]);

    const filteredVods = useMemo(() => {
        return vods.filter((vod) => {
            const matchesQuery = [
                vod.title,
                vod.player?.name,
                vod.player?.handle,
                getGameLabel(vod.game),
            ]
                .filter(Boolean)
                .some((value) =>
                    value?.toLowerCase().includes(query.toLowerCase()),
                );

            let matchesFilter = true;

            if (activeFilter === 'Ready') {
                matchesFilter = vod.status === 'ready';
            } else if (activeFilter === 'Processing') {
                matchesFilter = vod.status === 'processing';
            } else if (activeFilter === 'YouTube') {
                matchesFilter =
                    vod.source_type === 'youtube_embed' ||
                    vod.source_type === 'youtube_download';
            } else if (activeFilter === 'Uploads') {
                matchesFilter = vod.source_type === 'local';
            }

            const matchesGame = gameFilter === 'all' || vod.game === gameFilter;

            return matchesQuery && matchesFilter && matchesGame;
        });
    }, [activeFilter, gameFilter, query, vods]);

    function submit(event: FormEvent) {
        event.preventDefault();
        form.transform((data) => ({
            title: data.title,
            source_type: data.source_type,
            game: data.game,
            player_id: data.player_id,
            player_name: data.player_name,
            review_session_id: data.review_session_id,
            ...(data.source_type === 'local'
                ? { video: data.video }
                : { youtube_url: data.youtube_url }),
        }));
        form.post('/vods', {
            forceFormData: form.data.source_type === 'local',
            preserveScroll: true,
        });
    }

    function deleteVod() {
        if (!deleteTarget) {
            return;
        }

        deleteForm.delete(`/vods/${deleteTarget.id}`, {
            preserveScroll: true,
            onSuccess: () => setDeleteTarget(null),
        });
    }

    return (
        <>
            <Head title="VOD Library" />
            <div className="relative z-[1] min-h-0 flex-1 overflow-auto">
                <div className="p-7">
                    <div className="mb-4 flex items-end gap-5">
                        <div>
                            <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                Your library
                            </span>
                            <h1 className="mt-2 font-display text-[32px] leading-none font-bold whitespace-nowrap text-[#f4f1f7]">
                                VOD Library
                            </h1>
                            <p className="mt-2 text-[13px] text-[#a8a2b6]">
                                {vods.length} VODs · {players.length} players ·
                                League assets{' '}
                                {latestLeagueVersion ?? 'not synced'}
                            </p>
                        </div>
                        <div className="ml-auto flex items-center gap-2">
                            {filters.map((f) => (
                                <button
                                    key={f}
                                    type="button"
                                    onClick={() => setActiveFilter(f)}
                                    className={`rounded-full px-3.5 py-1.5 text-[12.5px] font-medium whitespace-nowrap transition-colors ${
                                        activeFilter === f
                                            ? 'bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white'
                                            : 'border border-white/[0.08] bg-[#15131b] text-[#a8a2b6] hover:text-[#f4f1f7]'
                                    }`}
                                >
                                    {f}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="grid grid-cols-[340px_1fr] gap-5">
                        {/* Import form */}
                        <form
                            onSubmit={submit}
                            className="flex h-fit flex-col gap-4 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                        >
                            <div>
                                <h2 className="text-base font-semibold text-[#f4f1f7]">
                                    Import VOD
                                </h2>
                                <p className="mt-1 text-[13px] text-[#a8a2b6]">
                                    Upload a file or attach a YouTube VOD.
                                </p>
                            </div>

                            <div className="rounded-lg border border-[#ffb13d]/30 bg-[#ffb13d]/10 px-3 py-2 text-[13px] text-[#ffb13d]">
                                Large local uploads need PHP to run with a
                                raised upload limit. The project dev command now
                                starts PHP with a 20 GB limit.
                            </div>

                            <div className="grid gap-1.5">
                                <label className="text-[13px] font-medium text-[#f4f1f7]">
                                    Title
                                </label>
                                <input
                                    type="text"
                                    value={form.data.title}
                                    onChange={(e) =>
                                        form.setData('title', e.target.value)
                                    }
                                    className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                />
                                {form.errors.title && (
                                    <p className="text-[13px] text-[#fb2c4d]">
                                        {form.errors.title}
                                    </p>
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <label className="text-[13px] font-medium text-[#f4f1f7]">
                                    Source
                                </label>
                                <select
                                    value={form.data.source_type}
                                    onChange={(e) =>
                                        form.setData(
                                            'source_type',
                                            e.target
                                                .value as typeof form.data.source_type,
                                        )
                                    }
                                    className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                >
                                    <option value="local">Local file</option>
                                    <option value="youtube_embed">
                                        YouTube embed
                                    </option>
                                    <option value="youtube_download">
                                        YouTube download
                                    </option>
                                </select>
                            </div>

                            <div className="grid gap-1.5">
                                <label className="text-[13px] font-medium text-[#f4f1f7]">
                                    Game
                                </label>
                                <select
                                    value={form.data.game}
                                    onChange={(event) =>
                                        form.setData(
                                            'game',
                                            event.target.value as SupportedGame,
                                        )
                                    }
                                    className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                    required
                                >
                                    {supportedGames.map((game) => (
                                        <option key={game} value={game}>
                                            {gameLabels[game]}
                                        </option>
                                    ))}
                                </select>
                                {form.errors.game && (
                                    <p className="text-[13px] text-[#fb2c4d]">
                                        {form.errors.game}
                                    </p>
                                )}
                            </div>

                            {form.data.source_type === 'local' ? (
                                <div className="grid gap-1.5">
                                    <label className="text-[13px] font-medium text-[#f4f1f7]">
                                        Video file
                                    </label>
                                    <input
                                        type="file"
                                        accept="video/*"
                                        onChange={(e) =>
                                            form.setData(
                                                'video',
                                                e.target.files?.[0] ?? null,
                                            )
                                        }
                                        className="rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 py-1.5 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                    {form.errors.video && (
                                        <p className="text-[13px] text-[#fb2c4d]">
                                            {form.errors.video}
                                        </p>
                                    )}
                                </div>
                            ) : (
                                <div className="grid gap-1.5">
                                    <label className="text-[13px] font-medium text-[#f4f1f7]">
                                        YouTube URL
                                    </label>
                                    <input
                                        type="text"
                                        value={form.data.youtube_url}
                                        onChange={(e) =>
                                            form.setData(
                                                'youtube_url',
                                                e.target.value,
                                            )
                                        }
                                        className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                    {form.errors.youtube_url && (
                                        <p className="text-[13px] text-[#fb2c4d]">
                                            {form.errors.youtube_url}
                                        </p>
                                    )}
                                </div>
                            )}

                            <div className="grid gap-1.5">
                                <label className="text-[13px] font-medium text-[#f4f1f7]">
                                    Player
                                </label>
                                <select
                                    value={form.data.player_id || 'new'}
                                    onChange={(e) =>
                                        form.setData(
                                            'player_id',
                                            e.target.value === 'new'
                                                ? ''
                                                : e.target.value,
                                        )
                                    }
                                    className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                >
                                    <option value="new">
                                        New or unassigned
                                    </option>
                                    {players.map((player) => (
                                        <option
                                            key={player.id}
                                            value={String(player.id)}
                                        >
                                            {player.name}
                                        </option>
                                    ))}
                                </select>
                                {!form.data.player_id && (
                                    <input
                                        type="text"
                                        placeholder="New player name"
                                        value={form.data.player_name}
                                        onChange={(e) =>
                                            form.setData(
                                                'player_name',
                                                e.target.value,
                                            )
                                        }
                                        className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                )}
                            </div>

                            <div className="grid gap-1.5">
                                <label className="text-[13px] font-medium text-[#f4f1f7]">
                                    Review session
                                </label>
                                <select
                                    value={
                                        form.data.review_session_id || 'none'
                                    }
                                    onChange={(e) =>
                                        form.setData(
                                            'review_session_id',
                                            e.target.value === 'none'
                                                ? ''
                                                : e.target.value,
                                        )
                                    }
                                    className="h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                >
                                    <option value="none">No session</option>
                                    {sessions.map((session) => (
                                        <option
                                            key={session.id}
                                            value={String(session.id)}
                                        >
                                            {session.title}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <button
                                type="submit"
                                disabled={form.processing}
                                className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                            >
                                <Plus className="size-4" />
                                Add VOD
                            </button>
                        </form>

                        {/* VOD Grid */}
                        <div>
                            <div className="mb-4 flex items-center gap-3">
                                <div className="relative flex-1">
                                    <Search className="pointer-events-none absolute top-2.5 left-3 size-4 text-[#6f6a80]" />
                                    <input
                                        type="text"
                                        placeholder="Search VODs"
                                        value={query}
                                        onChange={(e) =>
                                            setQuery(e.target.value)
                                        }
                                        className="h-10 w-full max-w-md rounded-xl border border-white/[0.08] bg-[#15131b] pr-3 pl-9 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                </div>
                                <select
                                    aria-label="Filter by game"
                                    value={gameFilter}
                                    onChange={(event) =>
                                        setGameFilter(
                                            event.target.value as
                                                | 'all'
                                                | SupportedGame,
                                        )
                                    }
                                    className="h-10 rounded-xl border border-white/[0.08] bg-[#15131b] px-3 text-[12.5px] text-[#f4f1f7] outline-none"
                                >
                                    <option value="all">All Games</option>
                                    {supportedGames.map((game) => (
                                        <option key={game} value={game}>
                                            {gameLabels[game]}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-3 gap-4">
                                {filteredVods.map((vod) => {
                                    const accent =
                                        sourceAccents[vod.source_type] ??
                                        '251,44,77';

                                    return (
                                        <div
                                            key={vod.id}
                                            className="group relative overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#15131b] transition hover:-translate-y-[3px] hover:border-[rgba(251,44,77,0.32)] hover:shadow-[0_24px_50px_-22px_rgba(251,44,77,0.42)]"
                                        >
                                            <Link
                                                href={`/vods/${vod.id}`}
                                                className="absolute inset-0 z-10 rounded-[18px]"
                                                aria-label={`Open ${vod.title}`}
                                            />
                                            <div
                                                className="relative aspect-video overflow-hidden"
                                                style={{
                                                    background: `radial-gradient(120% 95% at 50% 0%, rgba(${accent},.28), #0a0810 72%)`,
                                                }}
                                            >
                                                {vod.thumbnail_url && (
                                                    <img
                                                        src={vod.thumbnail_url}
                                                        alt=""
                                                        className="absolute inset-0 size-full object-cover"
                                                    />
                                                )}
                                                <div
                                                    className="absolute inset-0 opacity-55"
                                                    style={{
                                                        background:
                                                            vod.thumbnail_url
                                                                ? 'linear-gradient(to top, rgba(10,8,16,.85) 0%, rgba(10,8,16,.3) 100%)'
                                                                : 'repeating-linear-gradient(60deg,rgba(251,44,77,.06) 0 1px,transparent 1px 42px),repeating-linear-gradient(-60deg,rgba(167,139,250,.05) 0 1px,transparent 1px 42px)',
                                                    }}
                                                />
                                                <span
                                                    className={`absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 font-mono text-[9.5px] tracking-wide uppercase backdrop-blur-sm ${
                                                        vod.status === 'ready'
                                                            ? 'bg-[rgba(47,214,166,0.16)] text-[#2fd6a6]'
                                                            : 'bg-[rgba(255,177,61,0.16)] text-[#ffb13d]'
                                                    }`}
                                                >
                                                    <span
                                                        className="size-1.5 rounded-full"
                                                        style={{
                                                            background:
                                                                vod.status ===
                                                                'ready'
                                                                    ? '#2fd6a6'
                                                                    : '#ffb13d',
                                                        }}
                                                    />
                                                    {vod.status === 'ready'
                                                        ? 'Ready'
                                                        : 'Processing'}
                                                </span>
                                                <span className="absolute bottom-2.5 left-2.5 rounded-full border border-white/10 bg-black/65 px-2 py-1 font-mono text-[9px] tracking-wide text-white uppercase backdrop-blur-sm">
                                                    {getGameLabel(vod.game)}
                                                </span>
                                                {vod.created_at &&
                                                    new Date().getTime() -
                                                        new Date(
                                                            vod.created_at,
                                                        ).getTime() <
                                                        24 * 60 * 60 * 1000 && (
                                                        <span className="absolute top-3 right-3 rounded-full bg-[#fb2c4d] px-2 py-0.5 text-[9.5px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/30">
                                                            New
                                                        </span>
                                                    )}
                                                <div className="absolute top-1/2 left-1/2 grid size-[46px] -translate-x-1/2 -translate-y-1/2 scale-90 place-items-center rounded-full border border-white/20 bg-[rgba(12,8,12,.6)] text-white opacity-0 backdrop-blur-sm transition group-hover:scale-100 group-hover:opacity-100">
                                                    <Play className="size-5" />
                                                </div>
                                                {vod.status === 'ready' ? (
                                                    <span className="absolute right-2.5 bottom-2.5 rounded-md bg-[rgba(8,6,10,.7)] px-1.5 py-0.5 font-mono text-[10.5px] text-white">
                                                        {formatDuration(
                                                            vod.duration_seconds,
                                                        )}
                                                    </span>
                                                ) : (
                                                    <div className="absolute right-3 bottom-3 left-3">
                                                        <div className="h-1 overflow-hidden rounded-full bg-white/[0.14]">
                                                            <div
                                                                className="h-full bg-[#ffb13d]"
                                                                style={{
                                                                    width: '64%',
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                            <div className="relative p-4">
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setDeleteTarget(vod)
                                                    }
                                                    className="absolute top-3 right-3 z-20 grid size-8 place-items-center rounded-full border border-[rgba(251,44,77,0.24)] bg-[rgba(12,8,12,.86)] text-[#fb2c4d] opacity-0 transition group-hover:opacity-100 hover:bg-[rgba(251,44,77,0.16)] focus:opacity-100"
                                                    aria-label={`Delete ${vod.title}`}
                                                    title="Delete VOD"
                                                >
                                                    <Trash2 className="size-4" />
                                                </button>
                                                <div className="line-clamp-2 min-h-[37px] text-[14px] leading-snug font-semibold text-[#f4f1f7]">
                                                    {vod.title}
                                                </div>
                                                <div className="mt-3 flex items-center gap-2">
                                                    <span className="grid size-[23px] place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[10.5px] font-semibold text-white">
                                                        {
                                                            (vod.player?.name ??
                                                                'U')[0]
                                                        }
                                                    </span>
                                                    <span className="rounded-md bg-[#1c1925] px-1.5 py-0.5 font-mono text-[9.5px] tracking-wide text-[#a8a2b6] uppercase">
                                                        {vod.player?.name ??
                                                            'Unassigned'}
                                                    </span>
                                                    <span className="ml-auto inline-flex items-center gap-1 font-mono text-[11px] text-[#6f6a80]">
                                                        {sourceIcons[
                                                            vod.source_type
                                                        ] ?? sourceIcons.local}
                                                        {vod.timestamps_count}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}

                                {/* Import card */}
                                <button
                                    type="button"
                                    onClick={() => {
                                        const el =
                                            document.getElementById(
                                                'import-title',
                                            );
                                        el?.focus();
                                    }}
                                    className="flex flex-col items-center justify-center rounded-[18px] border-[1.5px] border-dashed border-white/[0.08] bg-[rgba(255,255,255,0.015)] p-7 text-center transition hover:border-[rgba(251,44,77,0.32)] hover:bg-[rgba(251,44,77,0.14)]"
                                >
                                    <span className="grid size-12 place-items-center rounded-[14px] bg-gradient-to-br from-[#ff4d68] to-[#e11d48] text-white shadow-lg shadow-[#fb2c4d]/40">
                                        <Plus className="size-5" />
                                    </span>
                                    <div className="mt-3.5 text-[15px] font-semibold text-[#f4f1f7]">
                                        Import VOD
                                    </div>
                                    <div className="mt-1 text-[12.5px] leading-relaxed text-[#6f6a80]">
                                        Drop a video file or paste a
                                        <br />
                                        YouTube link to start a review
                                    </div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <Dialog
                open={!!deleteTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <DialogContent className="border-white/[0.08] bg-[#15131b] text-[#f4f1f7] sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-[15px] font-semibold text-[#f4f1f7]">
                            Delete VOD?
                        </DialogTitle>
                        <DialogDescription className="text-[12.5px] text-[#a8a2b6]">
                            This will permanently remove{' '}
                            <strong className="text-[#f4f1f7]">
                                {deleteTarget?.title}
                            </strong>
                            , including timestamps, drawings, shares, and
                            downloaded files. This cannot be undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setDeleteTarget(null)}
                            className="rounded-full border border-white/[0.08] px-3.5 py-1.5 text-[12px] font-medium text-[#a8a2b6] hover:bg-white/[0.04] hover:text-[#f4f1f7]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deleteForm.processing}
                            onClick={deleteVod}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(251,44,77,0.25)] bg-[rgba(251,44,77,0.12)] px-4 py-1.5 text-[12px] font-semibold text-[#fb2c4d] hover:bg-[rgba(251,44,77,0.22)] disabled:opacity-50"
                        >
                            {deleteForm.processing
                                ? 'Deleting...'
                                : 'Delete VOD'}
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}

function formatDuration(seconds?: number | null) {
    if (!seconds) {
        return '0:00';
    }

    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);

    return `${m}:${String(s).padStart(2, '0')}`;
}
