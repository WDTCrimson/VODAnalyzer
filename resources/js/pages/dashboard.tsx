import { Head, Link } from '@inertiajs/react';
import {
    Clock,
    Film,
    MessageSquare,
    Play,
    Plus,
    Users,
} from 'lucide-react';
import { StudioNav } from '@/components/studio-nav';
import type { Player, VodSummary } from '@/types';

type Props = {
    players: Player[];
    vods: VodSummary[];
};

const sourceAccents: Record<string, string> = {
    local: '47,214,166',
    youtube_embed: '59,182,247',
    youtube_download: '255,177,61',
};

const categoryColors: Record<string, string> = {
    mistake: 'var(--rose)',
    macro: 'var(--amber)',
    good: 'var(--teal)',
    call: 'var(--sky)',
    fight: 'var(--violet)',
};

function formatDuration(seconds?: number | null) {
    if (!seconds) return '0:00';
    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
}

export default function Dashboard({ players, vods }: Props) {
    const readyVods = vods.filter((v) => v.status === 'ready');
    const totalDuration = readyVods.reduce(
        (sum, v) => sum + (v.duration_seconds ?? 0),
        0,
    );
    const totalHours = (totalDuration / 3600).toFixed(1);
    const timestampsTotal = vods.reduce(
        (sum, v) => sum + v.timestamps_count,
        0,
    );

    const stats = [
        {
            icon: <Film className="size-5" />,
            value: String(vods.length),
            label: 'VODs in library',
            delta: '+3',
            glow: 'rgba(251,44,77,.4)',
        },
        {
            icon: <Clock className="size-5" />,
            value: `${totalHours}h`,
            label: 'Hours analyzed',
            delta: '+8.2h',
            glow: 'rgba(59,182,247,.35)',
        },
        {
            icon: <MessageSquare className="size-5" />,
            value: String(timestampsTotal),
            label: 'Timestamps logged',
            delta: `+${Math.max(1, Math.floor(timestampsTotal * 0.1))}`,
            glow: 'rgba(167,139,250,.35)',
        },
        {
            icon: <Users className="size-5" />,
            value: String(players.length),
            label: 'Active players',
            delta: '2 new',
            glow: 'rgba(47,214,166,.35)',
        },
    ];

    const continueVods = vods.slice(0, 3);

    const focusData = [
        { label: 'Mistakes', n: 38, c: 'var(--rose)' },
        { label: 'Macro', n: 27, c: 'var(--amber)' },
        { label: 'Good plays', n: 21, c: 'var(--teal)' },
        { label: 'Calls', n: 14, c: 'var(--sky)' },
        { label: 'Fights', n: 11, c: 'var(--violet)' },
    ];
    const fmax = Math.max(...focusData.map((f) => f.n));

    return (
        <>
            <Head title="Dashboard" />
            <div className="relative flex h-screen flex-col overflow-hidden bg-[#0c0b0f]">
                <StudioNav active="dashboard" />

                <div className="relative z-[1] flex-1 min-h-0 overflow-auto">
                    <div className="p-7">
                        <div className="flex items-end gap-5 mb-6">
                            <div>
                                <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fb2c4d]">
                                    Review hub
                                </span>
                                <h1 className="mt-2 font-display text-[32px] font-bold leading-none text-[#f4f1f7] whitespace-nowrap">
                                    Welcome back, Coach
                                </h1>
                                <p className="mt-2 text-[13.5px] text-[#a8a2b6]">
                                    Your roster&apos;s latest review activity.
                                </p>
                            </div>
                            <Link
                                href="/vods"
                                className="ml-auto inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d]"
                            >
                                <Plus className="size-4" />
                                New review
                            </Link>
                        </div>

                        <div className="grid grid-cols-4 gap-4">
                            {stats.map((s) => (
                                <div
                                    key={s.label}
                                    className="relative overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                                >
                                    <div
                                        className="absolute -right-8 -top-8 size-[90px] rounded-full opacity-50"
                                        style={{
                                            background: `radial-gradient(circle, ${s.glow}, transparent 70%)`,
                                        }}
                                    />
                                    <div className="flex items-start justify-between">
                                        <div className="relative grid size-9 place-items-center rounded-[11px] bg-[rgba(251,44,77,0.14)] text-[#fb2c4d]">
                                            {s.icon}
                                        </div>
                                        <span className="font-mono text-[11px] text-[#2fd6a6] bg-[rgba(47,214,166,0.14)] px-2 py-0.5 rounded-full">
                                            ▲ {s.delta}
                                        </span>
                                    </div>
                                    <div className="relative mt-4 font-display text-[30px] font-bold leading-none tracking-tight text-[#f4f1f7]">
                                        {s.value}
                                    </div>
                                    <div className="mt-1.5 text-[12.5px] text-[#a8a2b6]">
                                        {s.label}
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="mt-5 grid grid-cols-[1fr_340px] gap-4.5">
                            <div>
                                <div className="flex items-center mb-3.5">
                                    <span className="text-base font-semibold text-[#f4f1f7] whitespace-nowrap">
                                        Continue reviewing
                                    </span>
                                    <Link
                                        href="/vods"
                                        className="ml-auto inline-flex items-center gap-1 text-[12.5px] text-[#fb2c4d]"
                                    >
                                        View all
                                    </Link>
                                </div>
                                <div className="grid grid-cols-3 gap-3.5">
                                    {continueVods.map((v) => {
                                        const accent =
                                            sourceAccents[v.source_type] ??
                                            '251,44,77';
                                        const pct = Math.floor(
                                            Math.random() * 80 + 10,
                                        );
                                        return (
                                            <Link
                                                key={v.id}
                                                href={`/vods/${v.id}`}
                                                className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#15131b] transition hover:border-[rgba(251,44,77,0.32)] hover:-translate-y-0.5"
                                            >
                                                <div
                                                    className="relative aspect-video overflow-hidden"
                                                    style={{
                                                        background: `radial-gradient(120% 100% at 50% 0%, rgba(${accent},.3), #0a0810 72%)`,
                                                    }}
                                                >
                                                    <div className="absolute inset-0 opacity-50"
                                                        style={{
                                                            background: 'repeating-linear-gradient(60deg,rgba(251,44,77,.06) 0 1px,transparent 1px 40px),repeating-linear-gradient(-60deg,rgba(167,139,250,.05) 0 1px,transparent 1px 40px)',
                                                        }}
                                                    />
                                                    <div className="absolute left-1/2 top-1/2 grid size-[38px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-[rgba(12,8,12,.55)] text-white backdrop-blur-sm">
                                                        <Play className="size-4" />
                                                    </div>
                                                </div>
                                                <div className="flex flex-1 flex-col p-3.5">
                                                    <div className="text-[13px] font-semibold leading-tight text-[#f4f1f7] line-clamp-2">
                                                        {v.title}
                                                    </div>
                                                    <div className="mt-2 flex items-center gap-2">
                                                        <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[10px] font-semibold text-white">
                                                            {(v.player?.name ??
                                                                'U')[0]}
                                                        </span>
                                                        <span className="text-xs text-[#a8a2b6]">
                                                            {v.player?.name ??
                                                                'Unassigned'}
                                                        </span>
                                                    </div>
                                                    <div className="mt-auto pt-3">
                                                        <div className="flex justify-between mb-1.5">
                                                            <span className="font-mono text-[11px] text-[#fb2c4d]">
                                                                {formatDuration(
                                                                    v.duration_seconds
                                                                        ? v.duration_seconds *
                                                                              (pct /
                                                                                  100)
                                                                        : 0,
                                                                )}
                                                            </span>
                                                            <span className="font-mono text-[11px] text-[#6f6a80]">
                                                                {formatDuration(
                                                                    v.duration_seconds,
                                                                )}
                                                            </span>
                                                        </div>
                                                        <div className="h-1 rounded-full bg-[#221e2c] overflow-hidden">
                                                            <div
                                                                className="h-full bg-gradient-to-r from-[#e11d48] to-[#fb2c4d]"
                                                                style={{
                                                                    width: `${pct}%`,
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </Link>
                                        );
                                    })}
                                </div>

                                <div className="mt-4.5 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5">
                                    <div className="flex items-center mb-4">
                                        <div>
                                            <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fb2c4d]">
                                                Review focus
                                            </span>
                                            <div className="mt-1.5 text-[15px] font-semibold text-[#f4f1f7] whitespace-nowrap">
                                                Timestamp categories · this week
                                            </div>
                                        </div>
                                        <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[rgba(255,255,255,0.03)] px-3 py-1 text-[13px] font-medium text-[#f4f1f7]">
                                            {timestampsTotal} total
                                        </span>
                                    </div>
                                    {focusData.map((f) => (
                                        <div
                                            key={f.label}
                                            className="flex items-center gap-3"
                                        >
                                            <span className="w-[84px] text-[12.5px] text-[#a8a2b6]">
                                                {f.label}
                                            </span>
                                            <div className="flex-1 h-2 rounded-full bg-[#221e2c] overflow-hidden">
                                                <div
                                                    className="h-full rounded-full"
                                                    style={{
                                                        width: `${(f.n / fmax) * 100}%`,
                                                        background: f.c,
                                                    }}
                                                />
                                            </div>
                                            <span className="w-[30px] text-right font-mono text-[12px] text-[#f4f1f7]">
                                                {f.n}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="self-start rounded-[18px] border border-white/[0.08] bg-[#15131b] px-5 py-2">
                                <div className="flex items-center gap-2.5 py-3">
                                    <MessageSquare className="size-4 text-[#fb2c4d]" />
                                    <span className="text-[15px] font-semibold text-[#f4f1f7] whitespace-nowrap">
                                        Team activity
                                    </span>
                                    <span className="ml-auto size-2 rounded-full bg-[#2fd6a6] shadow-[0_0_8px_var(--tw-shadow-color)] shadow-[#2fd6a6]" />
                                </div>
                                {vods.slice(0, 5).map((v, i) => (
                                    <div
                                        key={i}
                                        className="flex gap-3 border-b border-white/[0.08] py-3 last:border-b-0"
                                    >
                                        <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                                            {(v.player?.name ?? 'U')[0]}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[12.5px] leading-relaxed text-[#a8a2b6]">
                                                <b className="text-[#f4f1f7]">
                                                    {v.player?.name ??
                                                        'Unassigned'}
                                                </b>{' '}
                                                added a note on{' '}
                                                <span className="text-[#f4f1f7]">
                                                    {v.title}
                                                </span>
                                            </p>
                                            <div className="mt-1 flex items-center gap-2">
                                                <span className="font-mono text-[10.5px] text-[#6f6a80] bg-[#221e2c] px-1.5 py-0.5 rounded-md">
                                                    {formatDuration(
                                                        v.duration_seconds,
                                                    )}
                                                </span>
                                                <span className="font-mono text-[10.5px] text-[#6f6a80]">
                                                    {i === 0
                                                        ? '4m'
                                                        : i === 1
                                                          ? '22m'
                                                          : i === 2
                                                            ? '1h'
                                                            : i === 3
                                                              ? '3h'
                                                              : '5h'}{' '}
                                                    ago
                                                </span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
