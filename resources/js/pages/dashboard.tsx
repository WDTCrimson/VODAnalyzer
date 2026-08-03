import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    Clock,
    Film,
    GraduationCap,
    KeyRound,
    MessageSquare,
    MoreHorizontal,
    Play,
    Plus,
    Trash2,
    Users,
    X,
} from 'lucide-react';
import { useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import type { Player, VodSummary, Student } from '@/types';

type TimestampItem = {
    id: number;
    label: string;
    notes?: string | null;
    time_seconds: number;
    tags: string[];
    color: string;
    vod_id: number;
    vod_title?: string;
    player_name?: string;
    user_name?: string;
    created_at?: string;
};

type PageProps = {
    auth: {
        user: {
            id: number;
            name: string;
            email: string;
            role: 'coach' | 'student';
        };
    };
    players: Player[];
    vods: VodSummary[];
    timestamps: TimestampItem[];
    tagCounts: Record<string, number>;
    students: Student[];
    flash: {
        success?: string;
        error?: string;
    };
};

const sourceAccents: Record<string, string> = {
    local: '47,214,166',
    youtube_embed: '59,182,247',
    youtube_download: '255,177,61',
};

function formatDuration(seconds?: number | null) {
    if (!seconds) {
        return '0:00';
    }

    const m = Math.floor(seconds / 60);
    const s = Math.floor(seconds % 60);

    return `${m}:${String(s).padStart(2, '0')}`;
}

function formatAgo(date: Date) {
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) {
        return 'just now';
    }

    if (diffMins < 60) {
        return `${diffMins}m ago`;
    }

    if (diffHours < 24) {
        return `${diffHours}h ago`;
    }

    if (diffDays < 7) {
        return `${diffDays}d ago`;
    }

    return date.toLocaleDateString();
}

export default function Dashboard({
    players,
    vods,
    timestamps,
    tagCounts,
    students,
}: Omit<PageProps, 'auth'>) {
    const { auth, flash } = usePage<PageProps>().props;
    const isCoach = auth.user.role === 'coach';
    const readyVods = vods.filter((v) => v.status === 'ready');
    const totalDuration = readyVods.reduce(
        (sum, v) => sum + (v.duration_seconds ?? 0),
        0,
    );
    const totalHours = (totalDuration / 3600).toFixed(1);
    const timestampsTotal = timestamps.length;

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
            icon: isCoach ? (
                <GraduationCap className="size-5" />
            ) : (
                <Users className="size-5" />
            ),
            value: String(isCoach ? students.length : players.length),
            label: isCoach ? 'Students' : 'Active players',
            delta: isCoach ? `${students.length} enrolled` : '2 new',
            glow: 'rgba(47,214,166,.35)',
        },
    ];

    const continueVods = vods.slice(0, 3);

    const tagColorMap: Record<string, string> = {
        mistake: 'var(--rose)',
        macro: 'var(--amber)',
        good: 'var(--teal)',
        call: 'var(--sky)',
        fight: 'var(--violet)',
    };

    const focusData = Object.entries(tagCounts)
        .map(([tag, count]) => ({
            label: tag.charAt(0).toUpperCase() + tag.slice(1),
            n: count,
            c: tagColorMap[tag.toLowerCase()] ?? 'var(--violet)',
        }))
        .sort((a, b) => b.n - a.n)
        .slice(0, 6);

    const fmax =
        focusData.length > 0 ? Math.max(...focusData.map((f) => f.n)) : 1;

    const [showAddStudent, setShowAddStudent] = useState(false);
    const [resetTarget, setResetTarget] = useState<Student | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);

    const studentForm = useForm({ name: '', email: '', password: '' });
    const resetPasswordForm = useForm({ password: '' });
    const deleteForm = useForm({});

    function submitStudent(e: React.FormEvent) {
        e.preventDefault();
        studentForm.post('/students', {
            onSuccess: () => {
                studentForm.reset();
                setShowAddStudent(false);
            },
        });
    }

    function submitResetPassword(e: React.FormEvent) {
        e.preventDefault();

        if (!resetTarget) {
            return;
        }

        resetPasswordForm.post(`/students/${resetTarget.id}/password`, {
            onSuccess: () => {
                resetPasswordForm.reset();
                setResetTarget(null);
            },
        });
    }

    function submitDelete() {
        if (!deleteTarget) {
            return;
        }

        deleteForm.delete(`/students/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    }

    return (
        <>
            <Head title="Dashboard" />
            <div className="relative z-[1] min-h-0 flex-1 overflow-auto">
                <div className="p-7">
                    {flash?.success && (
                        <div className="mb-4 rounded-xl border border-[rgba(47,214,166,0.25)] bg-[rgba(47,214,166,0.08)] px-4 py-2.5 text-[13px] text-[#2fd6a6]">
                            {flash.success}
                        </div>
                    )}
                    {flash?.error && (
                        <div className="mb-4 rounded-xl border border-[rgba(251,44,77,0.25)] bg-[rgba(251,44,77,0.08)] px-4 py-2.5 text-[13px] text-[#fb2c4d]">
                            {flash.error}
                        </div>
                    )}
                    <div className="mb-6 flex items-end gap-5">
                        <div>
                            <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                Review hub
                            </span>
                            <h1 className="mt-2 font-display text-[32px] leading-none font-bold whitespace-nowrap text-[#f4f1f7]">
                                Welcome back, {auth.user.name.split(' ')[0]}
                            </h1>
                            <p className="mt-2 text-[13.5px] text-[#a8a2b6]">
                                {isCoach
                                    ? "Your roster's latest review activity."
                                    : 'Your assigned VODs and coach feedback.'}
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
                                    className="absolute -top-8 -right-8 size-[90px] rounded-full opacity-50"
                                    style={{
                                        background: `radial-gradient(circle, ${s.glow}, transparent 70%)`,
                                    }}
                                />
                                <div className="flex items-start justify-between">
                                    <div className="relative grid size-9 place-items-center rounded-[11px] bg-[rgba(251,44,77,0.14)] text-[#fb2c4d]">
                                        {s.icon}
                                    </div>
                                    <span className="rounded-full bg-[rgba(47,214,166,0.14)] px-2 py-0.5 font-mono text-[11px] text-[#2fd6a6]">
                                        ▲ {s.delta}
                                    </span>
                                </div>
                                <div className="relative mt-4 font-display text-[30px] leading-none font-bold tracking-tight text-[#f4f1f7]">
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
                            <div className="mb-3.5 flex items-center">
                                <span className="text-base font-semibold whitespace-nowrap text-[#f4f1f7]">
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
                                    const pct = ((v.id * 37) % 80) + 10;
                                    const isStudentVod =
                                        v.user && v.user.id !== auth.user.id;

                                    return (
                                        <Link
                                            key={v.id}
                                            href={`/vods/${v.id}`}
                                            className="group flex flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#15131b] transition hover:-translate-y-0.5 hover:border-[rgba(251,44,77,0.32)]"
                                        >
                                            <div
                                                className="relative aspect-video overflow-hidden"
                                                style={{
                                                    background: `radial-gradient(120% 100% at 50% 0%, rgba(${accent},.3), #0a0810 72%)`,
                                                }}
                                            >
                                                {v.thumbnail_url && (
                                                    <img
                                                        src={v.thumbnail_url}
                                                        alt=""
                                                        className="absolute inset-0 size-full object-cover"
                                                    />
                                                )}
                                                <div
                                                    className="absolute inset-0 opacity-50"
                                                    style={{
                                                        background:
                                                            v.thumbnail_url
                                                                ? 'linear-gradient(to top, rgba(10,8,16,.85) 0%, rgba(10,8,16,.3) 100%)'
                                                                : 'repeating-linear-gradient(60deg,rgba(251,44,77,.06) 0 1px,transparent 1px 40px),repeating-linear-gradient(-60deg,rgba(167,139,250,.05) 0 1px,transparent 1px 40px)',
                                                    }}
                                                />
                                                <div className="absolute top-1/2 left-1/2 grid size-[38px] -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border border-white/20 bg-[rgba(12,8,12,.55)] text-white backdrop-blur-sm">
                                                    <Play className="size-4" />
                                                </div>
                                                {isStudentVod && (
                                                    <div className="absolute top-2.5 left-2.5 rounded-full border border-white/[0.08] bg-[rgba(12,8,12,.7)] px-2 py-0.5 text-[10px] font-medium text-[#a8a2b6] backdrop-blur-sm">
                                                        {v.user?.name}
                                                    </div>
                                                )}
                                                {v.created_at &&
                                                    new Date().getTime() -
                                                        new Date(
                                                            v.created_at,
                                                        ).getTime() <
                                                        24 * 60 * 60 * 1000 && (
                                                        <div className="absolute top-2.5 right-2.5 rounded-full bg-[#fb2c4d] px-2 py-0.5 text-[10px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/30">
                                                            New
                                                        </div>
                                                    )}
                                            </div>
                                            <div className="flex flex-1 flex-col p-3.5">
                                                <div className="line-clamp-2 text-[13px] leading-tight font-semibold text-[#f4f1f7]">
                                                    {v.title}
                                                </div>
                                                <div className="mt-2 flex items-center gap-2">
                                                    <span className="grid size-5 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[10px] font-semibold text-white">
                                                        {
                                                            (v.player?.name ??
                                                                'U')[0]
                                                        }
                                                    </span>
                                                    <span className="text-xs text-[#a8a2b6]">
                                                        {v.player?.name ??
                                                            'Unassigned'}
                                                    </span>
                                                </div>
                                                <div className="mt-auto pt-3">
                                                    <div className="mb-1.5 flex justify-between">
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
                                                    <div className="h-1 overflow-hidden rounded-full bg-[#221e2c]">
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
                                <div className="mb-4 flex items-center">
                                    <div>
                                        <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                            Review focus
                                        </span>
                                        <div className="mt-1.5 text-[15px] font-semibold whitespace-nowrap text-[#f4f1f7]">
                                            Timestamp categories · this week
                                        </div>
                                    </div>
                                    <span className="ml-auto inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[rgba(255,255,255,0.03)] px-3 py-1 text-[13px] font-medium text-[#f4f1f7]">
                                        {timestampsTotal} total
                                    </span>
                                </div>
                                {focusData.length > 0 ? (
                                    focusData.map((f) => (
                                        <div
                                            key={f.label}
                                            className="flex items-center gap-3"
                                        >
                                            <span className="w-[84px] text-[12.5px] text-[#a8a2b6]">
                                                {f.label}
                                            </span>
                                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-[#221e2c]">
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
                                    ))
                                ) : (
                                    <div className="text-[13px] text-[#6f6a80]">
                                        No timestamp tags yet. Add tags when
                                        creating timestamps.
                                    </div>
                                )}
                            </div>

                            {isCoach && (
                                <div className="mt-4.5 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5">
                                    <div className="mb-4 flex items-center">
                                        <div>
                                            <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                                Roster
                                            </span>
                                            <div className="mt-1.5 text-[15px] font-semibold whitespace-nowrap text-[#f4f1f7]">
                                                Students
                                            </div>
                                        </div>
                                        <button
                                            onClick={() =>
                                                setShowAddStudent(
                                                    !showAddStudent,
                                                )
                                            }
                                            className="ml-auto inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-3 py-1.5 text-[12px] font-semibold text-white hover:from-[#ff5d75] hover:to-[#fb2c4d]"
                                        >
                                            <Plus className="size-3.5" />
                                            Add student
                                        </button>
                                    </div>

                                    {showAddStudent && (
                                        <form
                                            onSubmit={submitStudent}
                                            className="mb-4 rounded-xl border border-white/[0.08] bg-[#0c0b0f] p-4"
                                        >
                                            <div className="mb-3 flex items-center justify-between">
                                                <span className="text-[13px] font-semibold text-[#f4f1f7]">
                                                    Create student account
                                                </span>
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setShowAddStudent(false)
                                                    }
                                                    className="grid size-6 place-items-center rounded-full text-[#6f6a80] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                                                >
                                                    <X className="size-3.5" />
                                                </button>
                                            </div>
                                            <div className="grid grid-cols-3 gap-3">
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-medium text-[#a8a2b6]">
                                                        Name
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={
                                                            studentForm.data
                                                                .name
                                                        }
                                                        onChange={(e) =>
                                                            studentForm.setData(
                                                                'name',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-white/[0.08] bg-[#15131b] px-3 py-2 text-[13px] text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.4)]"
                                                        placeholder="Player name"
                                                        required
                                                    />
                                                </div>
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-medium text-[#a8a2b6]">
                                                        Email
                                                    </label>
                                                    <input
                                                        type="email"
                                                        value={
                                                            studentForm.data
                                                                .email
                                                        }
                                                        onChange={(e) =>
                                                            studentForm.setData(
                                                                'email',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-white/[0.08] bg-[#15131b] px-3 py-2 text-[13px] text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.4)]"
                                                        placeholder="student@email.com"
                                                        required
                                                    />
                                                </div>
                                                <div>
                                                    <label className="mb-1 block text-[11px] font-medium text-[#a8a2b6]">
                                                        Password
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={
                                                            studentForm.data
                                                                .password
                                                        }
                                                        onChange={(e) =>
                                                            studentForm.setData(
                                                                'password',
                                                                e.target.value,
                                                            )
                                                        }
                                                        className="w-full rounded-lg border border-white/[0.08] bg-[#15131b] px-3 py-2 text-[13px] text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.4)]"
                                                        placeholder="Auto or custom"
                                                    />
                                                </div>
                                            </div>
                                            {studentForm.errors.name && (
                                                <p className="mt-2 text-[11px] text-[#fb2c4d]">
                                                    {studentForm.errors.name}
                                                </p>
                                            )}
                                            {studentForm.errors.email && (
                                                <p className="mt-2 text-[11px] text-[#fb2c4d]">
                                                    {studentForm.errors.email}
                                                </p>
                                            )}
                                            {studentForm.errors.password && (
                                                <p className="mt-2 text-[11px] text-[#fb2c4d]">
                                                    {
                                                        studentForm.errors
                                                            .password
                                                    }
                                                </p>
                                            )}
                                            <div className="mt-3 flex justify-end">
                                                <button
                                                    type="submit"
                                                    disabled={
                                                        studentForm.processing
                                                    }
                                                    className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-1.5 text-[12px] font-semibold text-white hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                                >
                                                    {studentForm.processing
                                                        ? 'Creating...'
                                                        : 'Create account'}
                                                </button>
                                            </div>
                                        </form>
                                    )}

                                    {students.length > 0 ? (
                                        <>
                                            <style>{`
                                                    @keyframes studentFadeIn {
                                                        from { opacity: 0; transform: translateY(6px); }
                                                        to   { opacity: 1; transform: translateY(0); }
                                                    }
                                                `}</style>
                                            <div className="space-y-2">
                                                {students.map((s, i) => (
                                                    <div
                                                        key={s.id}
                                                        className="group relative flex items-center gap-3 rounded-xl border border-white/6 bg-[#0c0b0f] px-3 py-2.5 opacity-0 transition-colors hover:border-white/12 hover:bg-[#111018]"
                                                        style={{
                                                            animation:
                                                                'studentFadeIn 0.35s ease forwards',
                                                            animationDelay: `${i * 65}ms`,
                                                        }}
                                                    >
                                                        <span className="grid size-7 shrink-0 place-items-center rounded-full bg-linear-to-br from-[#ff8094] to-crimson text-[11px] font-semibold text-white">
                                                            {s.name[0]}
                                                        </span>
                                                        <div className="min-w-0 flex-1">
                                                            <div className="truncate text-[13px] font-medium text-[#f4f1f7]">
                                                                {s.name}
                                                            </div>
                                                            <div className="truncate text-[11px] text-[#6f6a80]">
                                                                {s.email}
                                                            </div>
                                                        </div>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger
                                                                asChild
                                                            >
                                                                <button className="grid size-6 place-items-center rounded-md text-[#6f6a80] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/6 hover:text-[#a8a2b6]">
                                                                    <MoreHorizontal className="size-3.5" />
                                                                </button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent
                                                                align="end"
                                                                className="min-w-39.5 border-white/8 bg-surface text-[#f4f1f7] shadow-xl shadow-black/50"
                                                            >
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        setResetTarget(
                                                                            s,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer gap-2 text-[12.5px] text-[#a8a2b6] focus:bg-white/6 focus:text-[#f4f1f7]"
                                                                >
                                                                    <KeyRound className="size-3.5" />
                                                                    Reset
                                                                    password
                                                                </DropdownMenuItem>
                                                                <DropdownMenuSeparator className="bg-white/6" />
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        setDeleteTarget(
                                                                            s,
                                                                        )
                                                                    }
                                                                    className="cursor-pointer gap-2 text-[12.5px] text-crimson focus:bg-[rgba(251,44,77,0.08)] focus:text-crimson"
                                                                >
                                                                    <Trash2 className="size-3.5" />
                                                                    Delete
                                                                    account
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </div>
                                                ))}
                                            </div>
                                        </>
                                    ) : (
                                        <div className="text-[13px] text-[#6f6a80]">
                                            No students yet. Add your first
                                            student to start sharing VODs.
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>

                        <div className="self-start rounded-[18px] border border-white/[0.08] bg-[#15131b] px-5 py-2">
                            <div className="flex items-center gap-2.5 py-3">
                                <MessageSquare className="size-4 text-[#fb2c4d]" />
                                <span className="text-[15px] font-semibold whitespace-nowrap text-[#f4f1f7]">
                                    Team activity
                                </span>
                                <span className="ml-auto size-2 rounded-full bg-[#2fd6a6] shadow-[0_0_8px_var(--tw-shadow-color)] shadow-[#2fd6a6]" />
                            </div>
                            {timestamps.slice(0, 8).map((ts) => {
                                const ago = ts.created_at
                                    ? formatAgo(new Date(ts.created_at))
                                    : '';
                                const actorName =
                                    ts.user_name ??
                                    ts.player_name ??
                                    'Unassigned';

                                return (
                                    <div
                                        key={ts.id}
                                        className="flex gap-3 border-b border-white/[0.08] py-3 last:border-b-0"
                                    >
                                        <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                                            {actorName[0]}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <p className="text-[12.5px] leading-relaxed text-[#a8a2b6]">
                                                <b className="text-[#f4f1f7]">
                                                    {actorName}
                                                </b>{' '}
                                                added a note on{' '}
                                                <span className="text-[#f4f1f7]">
                                                    {ts.vod_title ??
                                                        'Untitled VOD'}
                                                </span>
                                            </p>
                                            <div className="mt-1 flex items-center gap-2">
                                                <span className="rounded-md bg-[#221e2c] px-1.5 py-0.5 font-mono text-[10.5px] text-[#6f6a80]">
                                                    {formatDuration(
                                                        ts.time_seconds,
                                                    )}
                                                </span>
                                                {ts.tags.length > 0 && (
                                                    <span className="rounded-md bg-[#221e2c] px-1.5 py-0.5 font-mono text-[10.5px] text-[#a8a2b6]">
                                                        {ts.tags.join(', ')}
                                                    </span>
                                                )}
                                                {ago && (
                                                    <span className="font-mono text-[10.5px] text-[#6f6a80]">
                                                        {ago}
                                                    </span>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            </div>

            {/* Password Reset Dialog */}
            <Dialog
                open={!!resetTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setResetTarget(null);
                        resetPasswordForm.reset();
                    }
                }}
            >
                <DialogContent className="border-white/8 bg-surface text-[#f4f1f7] sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-[15px] font-semibold text-[#f4f1f7]">
                            Reset password
                        </DialogTitle>
                        <DialogDescription className="text-[12.5px] text-[#a8a2b6]">
                            Set a new password for{' '}
                            <strong className="text-[#f4f1f7]">
                                {resetTarget?.name}
                            </strong>
                            . They'll be asked to set their own on next login.
                        </DialogDescription>
                    </DialogHeader>
                    <form onSubmit={submitResetPassword} className="space-y-3">
                        <div>
                            <label className="mb-1 block text-[11px] font-medium text-[#a8a2b6]">
                                New password
                            </label>
                            <input
                                type="text"
                                value={resetPasswordForm.data.password}
                                onChange={(e) =>
                                    resetPasswordForm.setData(
                                        'password',
                                        e.target.value,
                                    )
                                }
                                className="w-full rounded-lg border border-white/8 bg-[#0c0b0f] px-3 py-2 text-[13px] text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.4)]"
                                placeholder="Min. 8 characters"
                                required
                                minLength={8}
                            />
                            {resetPasswordForm.errors.password && (
                                <p className="mt-1 text-[11px] text-crimson">
                                    {resetPasswordForm.errors.password}
                                </p>
                            )}
                        </div>
                        <div className="flex justify-end gap-2 pt-1">
                            <button
                                type="button"
                                onClick={() => {
                                    setResetTarget(null);
                                    resetPasswordForm.reset();
                                }}
                                className="rounded-full border border-white/8 px-3.5 py-1.5 text-[12px] font-medium text-[#a8a2b6] hover:bg-white/4 hover:text-[#f4f1f7]"
                            >
                                Cancel
                            </button>
                            <button
                                type="submit"
                                disabled={resetPasswordForm.processing}
                                className="inline-flex items-center gap-1.5 rounded-full bg-linear-to-br from-[#ff4d68] to-crimson px-4 py-1.5 text-[12px] font-semibold text-white hover:from-[#ff5d75] hover:to-crimson disabled:opacity-50"
                            >
                                {resetPasswordForm.processing
                                    ? 'Saving…'
                                    : 'Save password'}
                            </button>
                        </div>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Delete Confirm Dialog */}
            <Dialog
                open={!!deleteTarget}
                onOpenChange={(open) => {
                    if (!open) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <DialogContent className="border-white/8 bg-surface text-[#f4f1f7] sm:max-w-sm">
                    <DialogHeader>
                        <DialogTitle className="text-[15px] font-semibold text-[#f4f1f7]">
                            Delete student account?
                        </DialogTitle>
                        <DialogDescription className="text-[12.5px] text-[#a8a2b6]">
                            This will permanently remove{' '}
                            <strong className="text-[#f4f1f7]">
                                {deleteTarget?.name}
                            </strong>
                            's account and all associated data. This cannot be
                            undone.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="flex justify-end gap-2">
                        <button
                            type="button"
                            onClick={() => setDeleteTarget(null)}
                            className="rounded-full border border-white/8 px-3.5 py-1.5 text-[12px] font-medium text-[#a8a2b6] hover:bg-white/4 hover:text-[#f4f1f7]"
                        >
                            Cancel
                        </button>
                        <button
                            type="button"
                            disabled={deleteForm.processing}
                            onClick={submitDelete}
                            className="inline-flex items-center gap-1.5 rounded-full border border-[rgba(251,44,77,0.25)] bg-[rgba(251,44,77,0.12)] px-4 py-1.5 text-[12px] font-semibold text-crimson hover:bg-[rgba(251,44,77,0.22)] disabled:opacity-50"
                        >
                            {deleteForm.processing
                                ? 'Deleting…'
                                : 'Delete account'}
                        </button>
                    </div>
                </DialogContent>
            </Dialog>
        </>
    );
}
