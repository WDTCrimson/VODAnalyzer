import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    CheckCircle2,
    Clock,
    Gamepad2,
    NotebookPen,
    Play,
    Save,
    Sparkles,
    Target,
    TrendingUp,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import { StudioNav } from '@/components/studio-nav';
import type { Player } from '@/types';

type VodItem = {
    id: number;
    title: string;
    game: string;
    source_type: string;
    status: string;
    duration_seconds?: number | null;
    timestamps_count: number;
    created_at?: string | null;
    last_reviewed_at?: string | null;
};

type RecentTimestamp = {
    id: number;
    label: string;
    notes?: string | null;
    time_seconds: number;
    tags?: string[] | null;
    created_at?: string | null;
    vod?: {
        id: number;
        title: string;
    } | null;
};

type TagCount = {
    tag: string;
    count: number;
};

type Props = {
    player: Player;
    vods: VodItem[];
    recentTimestamps: RecentTimestamp[];
    tagCounts: TagCount[];
};

const listToText = (items?: string[] | null) => (items ?? []).join('\n');

const textToList = (value: string) =>
    value
        .split('\n')
        .map((item) => item.trim())
        .filter(Boolean);

export default function PlayerShow({
    player,
    vods,
    recentTimestamps,
    tagCounts,
}: Props) {
    const [improvementText, setImprovementText] = useState(
        listToText(player.improvement_items),
    );
    const [championText, setChampionText] = useState(
        listToText(player.champion_pool),
    );
    const [mapText, setMapText] = useState(listToText(player.map_pool));

    const form = useForm({
        name: player.name,
        handle: player.handle ?? '',
        primary_game: player.primary_game ?? 'league_of_legends',
        notes: player.notes ?? '',
        strengths: player.strengths ?? '',
        weaknesses: player.weaknesses ?? '',
        improvement_items: player.improvement_items ?? [],
        champion_pool: player.champion_pool ?? [],
        map_pool: player.map_pool ?? [],
        coach_note: '',
    });

    function submit(event: FormEvent) {
        event.preventDefault();

        form.transform((data) => ({
            ...data,
            improvement_items: textToList(improvementText),
            champion_pool: textToList(championText),
            map_pool: textToList(mapText),
        }));

        form.patch(`/players/${player.id}`, {
            preserveScroll: true,
            onSuccess: () => form.setData('coach_note', ''),
        });
    }

    const totalTimestamps = vods.reduce(
        (sum, vod) => sum + vod.timestamps_count,
        0,
    );

    return (
        <>
            <Head title={`${player.name} Profile`} />
            <div className="relative flex h-screen flex-col overflow-hidden bg-[#0c0b0f]">
                <StudioNav active="players" />

                <div className="relative z-[1] min-h-0 flex-1 overflow-auto">
                    <div className="p-7">
                        <div className="mb-6 flex items-end gap-5">
                            <div>
                                <Link
                                    href="/players"
                                    className="mb-4 inline-flex items-center gap-2 text-[13px] font-medium text-[#a8a2b6] hover:text-[#f4f1f7]"
                                >
                                    <ArrowLeft className="size-4" />
                                    Players
                                </Link>
                                <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                    Student profile
                                </span>
                                <h1 className="mt-2 font-display text-[32px] leading-none font-bold text-[#f4f1f7]">
                                    {player.name}
                                </h1>
                                <p className="mt-2 text-[13px] text-[#a8a2b6]">
                                    {player.handle
                                        ? `@${player.handle} · `
                                        : ''}
                                    {player.primary_game ?? 'league_of_legends'}
                                </p>
                            </div>

                            <div className="ml-auto grid grid-cols-3 gap-3">
                                <Stat
                                    label="VODs"
                                    value={player.vods_count ?? 0}
                                />
                                <Stat label="Notes" value={totalTimestamps} />
                                <Stat
                                    label="Sessions"
                                    value={player.review_sessions_count ?? 0}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-[minmax(0,1fr)_380px] gap-5">
                            <form
                                onSubmit={submit}
                                className="grid gap-5 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                            >
                                <div className="grid grid-cols-3 gap-3">
                                    <Field
                                        label="Name"
                                        error={form.errors.name}
                                    >
                                        <input
                                            type="text"
                                            value={form.data.name}
                                            onChange={(e) =>
                                                form.setData(
                                                    'name',
                                                    e.target.value,
                                                )
                                            }
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field
                                        label="Handle"
                                        error={form.errors.handle}
                                    >
                                        <input
                                            type="text"
                                            value={form.data.handle}
                                            onChange={(e) =>
                                                form.setData(
                                                    'handle',
                                                    e.target.value,
                                                )
                                            }
                                            className={inputClass}
                                        />
                                    </Field>
                                    <Field
                                        label="Primary game"
                                        error={form.errors.primary_game}
                                    >
                                        <input
                                            type="text"
                                            value={form.data.primary_game}
                                            onChange={(e) =>
                                                form.setData(
                                                    'primary_game',
                                                    e.target.value,
                                                )
                                            }
                                            className={inputClass}
                                        />
                                    </Field>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <ProfilePanel
                                        icon={<Sparkles className="size-4" />}
                                        title="Strengths"
                                    >
                                        <textarea
                                            value={form.data.strengths}
                                            onChange={(e) =>
                                                form.setData(
                                                    'strengths',
                                                    e.target.value,
                                                )
                                            }
                                            className={textareaClass}
                                        />
                                    </ProfilePanel>
                                    <ProfilePanel
                                        icon={<Target className="size-4" />}
                                        title="Weaknesses"
                                    >
                                        <textarea
                                            value={form.data.weaknesses}
                                            onChange={(e) =>
                                                form.setData(
                                                    'weaknesses',
                                                    e.target.value,
                                                )
                                            }
                                            className={textareaClass}
                                        />
                                    </ProfilePanel>
                                </div>

                                <div className="grid grid-cols-3 gap-4">
                                    <ProfilePanel
                                        icon={
                                            <CheckCircle2 className="size-4" />
                                        }
                                        title="Improve"
                                    >
                                        <textarea
                                            value={improvementText}
                                            onChange={(e) =>
                                                setImprovementText(
                                                    e.target.value,
                                                )
                                            }
                                            className={textareaClass}
                                        />
                                    </ProfilePanel>
                                    <ProfilePanel
                                        icon={<Zap className="size-4" />}
                                        title="Champion Pool"
                                    >
                                        <textarea
                                            value={championText}
                                            onChange={(e) =>
                                                setChampionText(e.target.value)
                                            }
                                            className={textareaClass}
                                        />
                                    </ProfilePanel>
                                    <ProfilePanel
                                        icon={<Gamepad2 className="size-4" />}
                                        title="Map Pool"
                                    >
                                        <textarea
                                            value={mapText}
                                            onChange={(e) =>
                                                setMapText(e.target.value)
                                            }
                                            className={textareaClass}
                                        />
                                    </ProfilePanel>
                                </div>

                                <ProfilePanel
                                    icon={<NotebookPen className="size-4" />}
                                    title="Profile Notes"
                                >
                                    <textarea
                                        value={form.data.notes}
                                        onChange={(e) =>
                                            form.setData(
                                                'notes',
                                                e.target.value,
                                            )
                                        }
                                        className="min-h-24 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 py-2 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                </ProfilePanel>

                                <div className="grid gap-3 rounded-xl border border-white/[0.08] bg-[#1c1925] p-4">
                                    <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                                        <Clock className="size-4 text-[#fb2c4d]" />
                                        Add Coach Note
                                    </div>
                                    <textarea
                                        value={form.data.coach_note}
                                        onChange={(e) =>
                                            form.setData(
                                                'coach_note',
                                                e.target.value,
                                            )
                                        }
                                        className="min-h-20 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 py-2 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]"
                                    />
                                </div>

                                <button
                                    type="submit"
                                    disabled={form.processing}
                                    className="ml-auto inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                >
                                    <Save className="size-4" />
                                    {form.processing
                                        ? 'Saving...'
                                        : 'Save profile'}
                                </button>
                            </form>

                            <div className="grid gap-5">
                                <SidePanel
                                    icon={<TrendingUp className="size-4" />}
                                    title="Feedback Trends"
                                >
                                    {tagCounts.length > 0 ? (
                                        <div className="grid gap-2">
                                            {tagCounts.map((tag) => (
                                                <div
                                                    key={tag.tag}
                                                    className="flex items-center gap-2"
                                                >
                                                    <span className="w-24 truncate text-[12.5px] text-[#a8a2b6]">
                                                        {tag.tag}
                                                    </span>
                                                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/[0.08]">
                                                        <div
                                                            className="h-full rounded-full bg-[#fb2c4d]"
                                                            style={{
                                                                width: `${Math.min(100, tag.count * 18)}%`,
                                                            }}
                                                        />
                                                    </div>
                                                    <span className="w-6 text-right font-mono text-[11px] text-[#f4f1f7]">
                                                        {tag.count}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <EmptyLine text="No tagged feedback yet." />
                                    )}
                                </SidePanel>

                                <SidePanel
                                    icon={<Play className="size-4" />}
                                    title="Recent VODs"
                                >
                                    <div className="grid gap-2">
                                        {vods.map((vod) => (
                                            <Link
                                                key={vod.id}
                                                href={`/vods/${vod.id}`}
                                                className="rounded-xl border border-white/[0.08] bg-[#0c0b0f] p-3 transition hover:border-[rgba(251,44,77,0.32)]"
                                            >
                                                <div className="line-clamp-1 text-[13px] font-semibold text-[#f4f1f7]">
                                                    {vod.title}
                                                </div>
                                                <div className="mt-2 flex items-center gap-2 text-[11.5px] text-[#a8a2b6]">
                                                    <span>{vod.status}</span>
                                                    <span>·</span>
                                                    <span>
                                                        {vod.timestamps_count}{' '}
                                                        notes
                                                    </span>
                                                </div>
                                            </Link>
                                        ))}
                                        {vods.length === 0 && (
                                            <EmptyLine text="No VODs attached yet." />
                                        )}
                                    </div>
                                </SidePanel>

                                <SidePanel
                                    icon={<NotebookPen className="size-4" />}
                                    title="Coach Notes"
                                >
                                    <div className="grid gap-2">
                                        {(player.coach_notes ?? [])
                                            .slice()
                                            .reverse()
                                            .map((note) => (
                                                <div
                                                    key={`${note.created_at}-${note.body}`}
                                                    className="rounded-xl border border-white/[0.08] bg-[#0c0b0f] p-3"
                                                >
                                                    <p className="text-[12.5px] leading-relaxed text-[#dcd9e6]">
                                                        {note.body}
                                                    </p>
                                                    <div className="mt-2 text-[11px] text-[#6f6a80]">
                                                        {formatDate(
                                                            note.created_at,
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        {(player.coach_notes ?? []).length ===
                                            0 && (
                                            <EmptyLine text="No profile notes yet." />
                                        )}
                                    </div>
                                </SidePanel>

                                <SidePanel
                                    icon={<Clock className="size-4" />}
                                    title="Recent Feedback"
                                >
                                    <div className="grid gap-2">
                                        {recentTimestamps.map((timestamp) => (
                                            <div
                                                key={timestamp.id}
                                                className="rounded-xl border border-white/[0.08] bg-[#0c0b0f] p-3"
                                            >
                                                <div className="text-[13px] font-semibold text-[#f4f1f7]">
                                                    {timestamp.label}
                                                </div>
                                                <div className="mt-1 text-[11.5px] text-[#a8a2b6]">
                                                    {timestamp.vod?.title ??
                                                        'VOD'}{' '}
                                                    ·{' '}
                                                    {formatTime(
                                                        timestamp.time_seconds,
                                                    )}
                                                </div>
                                            </div>
                                        ))}
                                        {recentTimestamps.length === 0 && (
                                            <EmptyLine text="No timestamp feedback yet." />
                                        )}
                                    </div>
                                </SidePanel>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

const inputClass =
    'h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]';

const textareaClass =
    'min-h-36 resize-y rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 py-2 text-[13px] leading-relaxed text-[#f4f1f7] outline-none focus:border-[rgba(251,44,77,0.32)]';

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="min-w-24 rounded-[14px] border border-white/[0.08] bg-[#15131b] px-4 py-3">
            <div className="font-mono text-[18px] font-semibold text-[#f4f1f7]">
                {value}
            </div>
            <div className="mt-1 text-[11px] font-medium tracking-wide text-[#6f6a80] uppercase">
                {label}
            </div>
        </div>
    );
}

function Field({
    label,
    error,
    children,
}: {
    label: string;
    error?: string;
    children: ReactNode;
}) {
    return (
        <label className="grid gap-1.5">
            <span className="text-[13px] font-medium text-[#f4f1f7]">
                {label}
            </span>
            {children}
            {error && (
                <span className="text-[12px] text-[#fb2c4d]">{error}</span>
            )}
        </label>
    );
}

function ProfilePanel({
    icon,
    title,
    children,
}: {
    icon: ReactNode;
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="grid gap-3 rounded-xl border border-white/[0.08] bg-[#1c1925] p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                <span className="text-[#fb2c4d]">{icon}</span>
                {title}
            </div>
            {children}
        </div>
    );
}

function SidePanel({
    icon,
    title,
    children,
}: {
    icon: ReactNode;
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5">
            <div className="mb-4 flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                <span className="text-[#fb2c4d]">{icon}</span>
                {title}
            </div>
            {children}
        </div>
    );
}

function EmptyLine({ text }: { text: string }) {
    return <div className="text-[12.5px] text-[#6f6a80]">{text}</div>;
}

function formatTime(seconds: number) {
    const safeSeconds = Number.isFinite(seconds) ? seconds : 0;
    const minutes = Math.floor(safeSeconds / 60);
    const remainder = Math.floor(safeSeconds % 60);
    return `${minutes}:${String(remainder).padStart(2, '0')}`;
}

function formatDate(value: string) {
    return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
    }).format(new Date(value));
}
