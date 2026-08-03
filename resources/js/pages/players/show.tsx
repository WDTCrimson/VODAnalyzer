import { Head, Link, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    BarChart2,
    CheckCircle2,
    Clock,
    Gamepad2,
    NotebookPen,
    Play,
    Plus,
    Save,
    Sparkles,
    Target,
    TrendingUp,
    Trash2,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
import type { ImprovementItem, Player, PoolItem } from '@/types';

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

type ActivityMonth = {
    month: string;
    timestamps: number;
    vods: number;
};

type Props = {
    player: Player;
    vods: VodItem[];
    recentTimestamps: RecentTimestamp[];
    tagCounts: TagCount[];
    activityByMonth: ActivityMonth[];
};

const todayInputValue = () => {
    const date = new Date();
    date.setMinutes(date.getMinutes() - date.getTimezoneOffset());

    return date.toISOString().slice(0, 10);
};

const blankImprovement = (): ImprovementItem => ({
    title: '',
    progress: 0,
    status: 'todo',
});

const blankPoolItem = (): PoolItem => ({
    name: '',
    proficiency: 3,
    notes: '',
});

const normalizeImprovementItems = (
    items?: Array<ImprovementItem | string> | null,
): ImprovementItem[] =>
    (items ?? []).map((item) =>
        typeof item === 'string'
            ? { title: item, progress: 0, status: 'todo' }
            : {
                  title: item.title ?? '',
                  progress: Number(item.progress ?? 0),
                  status: item.status ?? 'todo',
              },
    );

const normalizePoolItems = (
    items?: Array<PoolItem | string> | null,
): PoolItem[] =>
    (items ?? []).map((item) =>
        typeof item === 'string'
            ? { name: item, proficiency: 3, notes: '' }
            : {
                  name: item.name ?? '',
                  proficiency: Number(item.proficiency ?? 3),
                  notes: item.notes ?? '',
              },
    );

export default function PlayerShow({
    player,
    vods,
    recentTimestamps,
    tagCounts,
    activityByMonth,
}: Props) {
    const [improvementItems, setImprovementItems] = useState<ImprovementItem[]>(
        normalizeImprovementItems(player.improvement_items),
    );
    const [championPool, setChampionPool] = useState<PoolItem[]>(
        normalizePoolItems(player.champion_pool),
    );
    const [mapPool, setMapPool] = useState<PoolItem[]>(
        normalizePoolItems(player.map_pool),
    );

    const profileForm = useForm({
        name: player.name,
        handle: player.handle ?? '',
        primary_game: player.primary_game ?? 'league_of_legends',
        notes: player.notes ?? '',
        strengths: player.strengths ?? '',
        weaknesses: player.weaknesses ?? '',
        improvement_items: normalizeImprovementItems(player.improvement_items),
        champion_pool: normalizePoolItems(player.champion_pool),
        map_pool: normalizePoolItems(player.map_pool),
    });
    const noteForm = useForm({
        body: '',
        note_date: todayInputValue(),
    });

    function submitProfile(event: FormEvent) {
        event.preventDefault();

        profileForm.transform((data) => ({
            ...data,
            improvement_items: improvementItems.filter((item) =>
                item.title.trim(),
            ),
            champion_pool: championPool.filter((item) => item.name.trim()),
            map_pool: mapPool.filter((item) => item.name.trim()),
        }));

        profileForm.patch(`/players/${player.id}`, {
            preserveScroll: true,
        });
    }

    function submitCoachNote(event: FormEvent) {
        event.preventDefault();

        noteForm.post(`/players/${player.id}/coach-notes`, {
            preserveScroll: true,
            onSuccess: () => noteForm.reset('body'),
        });
    }

    const totalTimestamps = vods.reduce(
        (sum, vod) => sum + vod.timestamps_count,
        0,
    );
    const coachNotes = (player.coach_notes ?? []).slice().sort((a, b) => {
        const aDate = a.note_date ?? a.created_at;
        const bDate = b.note_date ?? b.created_at;

        return new Date(bDate).getTime() - new Date(aDate).getTime();
    });

    return (
        <>
            <Head title={`${player.name} Profile`} />
            <>
                {/* Fixed page header */}
                <div className="shrink-0 border-b border-white/6 bg-[#0c0b0f] px-8 py-4">
                    <Link
                        href="/players"
                        className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#6f6a80] transition-colors hover:text-[#f4f1f7]"
                    >
                        <ArrowLeft className="size-3.5" />
                        Players
                    </Link>
                    <div className="mt-3 flex items-center gap-4">
                        <span className="grid size-12 shrink-0 place-items-center rounded-full bg-linear-to-br from-[#ff8094] to-crimson text-lg font-bold text-white">
                            {player.name[0]}
                        </span>
                        <div>
                            <span className="block font-mono text-[10px] font-medium tracking-[0.26em] text-crimson uppercase">
                                Student profile
                            </span>
                            <h1 className="mt-0.5 font-display text-[26px] leading-none font-bold text-[#f4f1f7]">
                                {player.name}
                            </h1>
                            {(player.handle || player.primary_game) && (
                                <p className="mt-1 text-[12.5px] text-[#a8a2b6]">
                                    {player.handle
                                        ? `@${player.handle} · `
                                        : ''}
                                    {player.primary_game ?? 'league_of_legends'}
                                </p>
                            )}
                        </div>
                        <div className="ml-auto flex gap-3">
                            <Stat label="VODs" value={player.vods_count ?? 0} />
                            <Stat label="Notes" value={totalTimestamps} />
                            <Stat
                                label="Sessions"
                                value={player.review_sessions_count ?? 0}
                            />
                        </div>
                    </div>
                </div>

                {/* Two independently-scrolling columns */}
                <div className="grid min-h-0 flex-1 grid-cols-[1fr_360px]">
                    {/* Left: editing forms */}
                    <div className="space-y-5 overflow-y-auto border-r border-white/6 p-7">
                        <form
                            onSubmit={submitProfile}
                            className="grid gap-6 rounded-[18px] border border-white/8 bg-surface p-6"
                        >
                            <div className="grid grid-cols-3 gap-4">
                                <Field
                                    label="Name"
                                    error={profileForm.errors.name}
                                >
                                    <input
                                        type="text"
                                        value={profileForm.data.name}
                                        onChange={(e) =>
                                            profileForm.setData(
                                                'name',
                                                e.target.value,
                                            )
                                        }
                                        className={inputClass}
                                    />
                                </Field>
                                <Field
                                    label="Handle"
                                    error={profileForm.errors.handle}
                                >
                                    <input
                                        type="text"
                                        value={profileForm.data.handle}
                                        onChange={(e) =>
                                            profileForm.setData(
                                                'handle',
                                                e.target.value,
                                            )
                                        }
                                        className={inputClass}
                                    />
                                </Field>
                                <Field
                                    label="Primary game"
                                    error={profileForm.errors.primary_game}
                                >
                                    <input
                                        type="text"
                                        value={profileForm.data.primary_game}
                                        onChange={(e) =>
                                            profileForm.setData(
                                                'primary_game',
                                                e.target
                                                    .value as typeof profileForm.data.primary_game,
                                            )
                                        }
                                        className={inputClass}
                                    />
                                </Field>
                            </div>

                            <div className="grid grid-cols-2 gap-5">
                                <ProfilePanel
                                    icon={<Sparkles className="size-4" />}
                                    title="Strengths"
                                >
                                    <textarea
                                        value={profileForm.data.strengths}
                                        onChange={(e) =>
                                            profileForm.setData(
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
                                        value={profileForm.data.weaknesses}
                                        onChange={(e) =>
                                            profileForm.setData(
                                                'weaknesses',
                                                e.target.value,
                                            )
                                        }
                                        className={textareaClass}
                                    />
                                </ProfilePanel>
                            </div>

                            <ProfilePanel
                                icon={<CheckCircle2 className="size-4" />}
                                title="Improve"
                            >
                                <ImprovementEditor
                                    items={improvementItems}
                                    onChange={setImprovementItems}
                                />
                            </ProfilePanel>
                            <ProfilePanel
                                icon={<Zap className="size-4" />}
                                title="Champion Pool"
                            >
                                <PoolEditor
                                    items={championPool}
                                    onChange={setChampionPool}
                                    placeholder="Champion"
                                />
                            </ProfilePanel>
                            <ProfilePanel
                                icon={<Gamepad2 className="size-4" />}
                                title="Map Pool"
                            >
                                <PoolEditor
                                    items={mapPool}
                                    onChange={setMapPool}
                                    placeholder="Map"
                                />
                            </ProfilePanel>

                            <ProfilePanel
                                icon={<NotebookPen className="size-4" />}
                                title="Profile Notes"
                            >
                                <textarea
                                    value={profileForm.data.notes}
                                    onChange={(e) =>
                                        profileForm.setData(
                                            'notes',
                                            e.target.value,
                                        )
                                    }
                                    className="min-h-24 w-full rounded-xl border border-white/8 bg-[#0c0b0f] px-3 py-2 text-[13px] text-[#f4f1f7] outline-none focus:border-crimson-line"
                                />
                            </ProfilePanel>

                            <button
                                type="submit"
                                disabled={profileForm.processing}
                                className="ml-auto inline-flex items-center gap-2 rounded-full bg-linear-to-br from-[#ff4d68] to-crimson px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-crimson/40 disabled:opacity-50"
                            >
                                <Save className="size-4" />
                                {profileForm.processing
                                    ? 'Saving...'
                                    : 'Save profile'}
                            </button>
                        </form>

                        <form
                            onSubmit={submitCoachNote}
                            className="grid gap-4 rounded-[18px] border border-white/8 bg-surface p-6"
                        >
                            <div className="flex items-center gap-3">
                                <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                                    <Clock className="size-4 text-crimson" />
                                    Add Dated Coach Note
                                </div>
                                <input
                                    type="date"
                                    value={noteForm.data.note_date}
                                    onChange={(e) =>
                                        noteForm.setData(
                                            'note_date',
                                            e.target.value,
                                        )
                                    }
                                    className="ml-auto h-9 rounded-xl border border-white/8 bg-[#0c0b0f] px-3 font-mono text-[12px] text-[#f4f1f7] outline-none focus:border-crimson-line"
                                />
                            </div>
                            <textarea
                                value={noteForm.data.body}
                                onChange={(e) =>
                                    noteForm.setData('body', e.target.value)
                                }
                                placeholder="Write your coaching observation…"
                                className="min-h-28 rounded-xl border border-white/8 bg-[#0c0b0f] px-3 py-2.5 text-[13px] leading-relaxed text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-crimson-line"
                            />
                            {noteForm.errors.body && (
                                <span className="text-[12px] text-crimson">
                                    {noteForm.errors.body}
                                </span>
                            )}
                            <button
                                type="submit"
                                disabled={noteForm.processing}
                                className="ml-auto inline-flex items-center gap-2 rounded-full bg-linear-to-br from-[#ff4d68] to-crimson px-4 py-2.5 text-[13px] font-semibold text-white shadow-lg shadow-crimson/40 disabled:opacity-50"
                            >
                                <Plus className="size-4" />
                                {noteForm.processing ? 'Adding...' : 'Add note'}
                            </button>
                        </form>
                    </div>

                    {/* Right: read-only panels */}
                    <div className="space-y-4 overflow-y-auto p-5">
                        <SidePanel
                            icon={<BarChart2 className="size-4" />}
                            title="Review Activity"
                        >
                            <ActivityChart data={activityByMonth} />
                        </SidePanel>
                        <SidePanel
                            icon={<TrendingUp className="size-4" />}
                            title="Feedback Trends"
                        >
                            {tagCounts.length > 0 ? (
                                <div className="grid gap-2.5">
                                    {tagCounts.map((tag) => (
                                        <div
                                            key={tag.tag}
                                            className="flex items-center gap-2"
                                        >
                                            <span className="w-24 truncate text-[12.5px] text-[#a8a2b6]">
                                                {tag.tag}
                                            </span>
                                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/8">
                                                <div
                                                    className="h-full rounded-full bg-crimson"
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
                                        className="rounded-xl border border-white/8 bg-[#0c0b0f] p-3.5 transition hover:border-crimson-line"
                                    >
                                        <div className="line-clamp-1 text-[13px] font-semibold text-[#f4f1f7]">
                                            {vod.title}
                                        </div>
                                        <div className="mt-1.5 flex items-center gap-2 text-[11.5px] text-[#a8a2b6]">
                                            <span>{vod.status}</span>
                                            <span>·</span>
                                            <span>
                                                {vod.timestamps_count} notes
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
                                {coachNotes.map((note) => (
                                    <div
                                        key={`${note.created_at}-${note.body}`}
                                        className="relative rounded-xl border border-white/8 bg-[#0c0b0f] p-3.5 pl-5"
                                    >
                                        <span className="absolute top-4 left-0 h-2 w-2 -translate-x-1/2 rounded-full bg-crimson" />
                                        <div className="mb-2 flex items-center gap-2">
                                            <span className="rounded-full bg-crimson-bg px-2 py-0.5 font-mono text-[11px] text-crimson">
                                                {formatDate(
                                                    note.note_date ??
                                                        note.created_at,
                                                )}
                                            </span>
                                            <span className="text-[10.5px] text-[#6f6a80]">
                                                saved{' '}
                                                {formatDate(note.created_at)}
                                            </span>
                                        </div>
                                        <p className="text-[12.5px] leading-relaxed whitespace-pre-wrap text-[#dcd9e6]">
                                            {note.body}
                                        </p>
                                    </div>
                                ))}
                                {coachNotes.length === 0 && (
                                    <EmptyLine text="No dated notes yet." />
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
                                        className="rounded-xl border border-white/8 bg-[#0c0b0f] p-3.5"
                                    >
                                        <div className="text-[13px] font-semibold text-[#f4f1f7]">
                                            {timestamp.label}
                                        </div>
                                        <div className="mt-1 text-[11.5px] text-[#a8a2b6]">
                                            {timestamp.vod?.title ?? 'VOD'} ·{' '}
                                            {formatTime(timestamp.time_seconds)}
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
            </>
        </>
    );
}

const inputClass =
    'h-9 rounded-xl border border-white/8 bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none focus:border-crimson-line';

const textareaClass =
    'min-h-36 resize-y rounded-xl border border-white/8 bg-[#0c0b0f] px-3 py-2 text-[13px] leading-relaxed text-[#f4f1f7] outline-none focus:border-crimson-line';

function Stat({ label, value }: { label: string; value: number }) {
    return (
        <div className="min-w-24 rounded-[14px] border border-white/8 bg-surface px-4 py-3">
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
            {error && <span className="text-[12px] text-crimson">{error}</span>}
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
        <div className="grid gap-3 rounded-xl border border-white/8 bg-surface-2 p-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                <span className="text-crimson">{icon}</span>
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
        <div className="rounded-[18px] border border-white/8 bg-surface p-5">
            <div className="mb-4 flex items-center gap-2 text-[13px] font-semibold text-[#f4f1f7]">
                <span className="text-crimson">{icon}</span>
                {title}
            </div>
            {children}
        </div>
    );
}

const COMFORT_LEVELS = [
    {
        label: 'Z',
        set: 5,
        textClass: 'text-yellow-400',
        bgClass: 'bg-yellow-400/10 border-yellow-400/30',
    },
    {
        label: 'S',
        set: 4,
        textClass: 'text-crimson',
        bgClass: 'bg-[rgba(251,44,77,0.15)] border-[rgba(251,44,77,0.3)]',
    },
    {
        label: 'A',
        set: 3,
        textClass: 'text-violet-400',
        bgClass: 'bg-violet-400/10 border-violet-400/25',
    },
    {
        label: 'B',
        set: 2,
        textClass: 'text-sky-400',
        bgClass: 'bg-sky-400/10 border-sky-400/25',
    },
    {
        label: 'C',
        set: 1,
        textClass: 'text-[#a8a2b6]',
        bgClass: 'bg-white/5 border-white/15',
    },
    {
        label: 'D',
        set: 0,
        textClass: 'text-[#6f6a80]',
        bgClass: 'bg-white/[0.03] border-white/8',
    },
] as const;

function getComfortLevel(proficiency: number) {
    if (proficiency >= 5) {
        return COMFORT_LEVELS[0];
    } // Z

    if (proficiency >= 4) {
        return COMFORT_LEVELS[1];
    } // S

    if (proficiency >= 3) {
        return COMFORT_LEVELS[2];
    } // A

    if (proficiency >= 2) {
        return COMFORT_LEVELS[3];
    } // B

    if (proficiency >= 1) {
        return COMFORT_LEVELS[4];
    } // C

    return COMFORT_LEVELS[5]; // D
}

function ImprovementEditor({
    items,
    onChange,
}: {
    items: ImprovementItem[];
    onChange: (items: ImprovementItem[]) => void;
}) {
    const visibleItems = items.length > 0 ? items : [blankImprovement()];

    function updateItem(index: number, patch: Partial<ImprovementItem>) {
        onChange(
            visibleItems.map((item, i) =>
                i === index ? { ...item, ...patch } : item,
            ),
        );
    }

    function removeItem(index: number) {
        onChange(visibleItems.filter((_, i) => i !== index));
    }

    const statusColors: Record<ImprovementItem['status'], string> = {
        todo: 'text-[#6f6a80]',
        in_progress: 'text-amber-400',
        done: 'text-[#2fd6a6]',
    };

    return (
        <div>
            <div className="mb-1.5 grid grid-cols-[1fr_172px_100px_24px] items-center gap-3 px-3">
                <span className="text-[10.5px] font-medium tracking-[0.12em] text-[#6f6a80] uppercase">
                    Skill / habit
                </span>
                <span className="text-[10.5px] font-medium tracking-[0.12em] text-[#6f6a80] uppercase">
                    Progress
                </span>
                <span className="text-[10.5px] font-medium tracking-[0.12em] text-[#6f6a80] uppercase">
                    Status
                </span>
                <span />
            </div>
            <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/8">
                {visibleItems.map((item, index) => (
                    <div
                        key={index}
                        className="group grid grid-cols-[1fr_172px_100px_24px] items-center gap-3 bg-[#0c0b0f] px-3 py-2.5 hover:bg-[#111018]"
                    >
                        <input
                            type="text"
                            value={item.title}
                            onChange={(e) =>
                                updateItem(index, { title: e.target.value })
                            }
                            className="min-w-0 bg-transparent text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#4a4558]"
                            placeholder="Skill or habit"
                        />
                        <div className="flex items-center gap-2">
                            <input
                                type="range"
                                min={0}
                                max={100}
                                step={5}
                                value={item.progress}
                                onChange={(e) =>
                                    updateItem(index, {
                                        progress: Number(e.target.value),
                                    })
                                }
                                className="min-w-0 flex-1 accent-crimson"
                            />
                            <span className="w-9 shrink-0 text-right font-mono text-[11px] text-[#6f6a80]">
                                {item.progress}%
                            </span>
                        </div>
                        <select
                            value={item.status}
                            onChange={(e) =>
                                updateItem(index, {
                                    status: e.target
                                        .value as ImprovementItem['status'],
                                })
                            }
                            className={`bg-transparent text-[12px] font-medium outline-none ${statusColors[item.status]}`}
                        >
                            <option value="todo">To do</option>
                            <option value="in_progress">In progress</option>
                            <option value="done">Done</option>
                        </select>
                        <button
                            type="button"
                            onClick={() => removeItem(index)}
                            className="grid size-6 place-items-center rounded-md text-[#6f6a80] opacity-0 transition-opacity group-hover:opacity-100 hover:text-crimson"
                        >
                            <Trash2 className="size-3.5" />
                        </button>
                    </div>
                ))}
            </div>
            <button
                type="button"
                onClick={() => onChange([...visibleItems, blankImprovement()])}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/8 py-2 text-[12px] font-medium text-[#6f6a80] hover:border-white/20 hover:text-[#a8a2b6]"
            >
                <Plus className="size-3.5" />
                Add item
            </button>
        </div>
    );
}

function PoolEditor({
    items,
    onChange,
    placeholder,
}: {
    items: PoolItem[];
    onChange: (items: PoolItem[]) => void;
    placeholder: string;
}) {
    const visibleItems = items.length > 0 ? items : [blankPoolItem()];

    function updateItem(index: number, patch: Partial<PoolItem>) {
        onChange(
            visibleItems.map((item, i) =>
                i === index ? { ...item, ...patch } : item,
            ),
        );
    }

    function removeItem(index: number) {
        onChange(visibleItems.filter((_, i) => i !== index));
    }

    return (
        <div>
            <div className="mb-1.5 flex items-center gap-3 px-3">
                <span className="flex-1 text-[10.5px] font-medium tracking-[0.12em] text-[#6f6a80] uppercase">
                    {placeholder}
                </span>
                <span className="text-[10.5px] font-medium tracking-[0.12em] text-[#6f6a80] uppercase">
                    Comfort level
                </span>
                <span className="w-6" />
            </div>
            <div className="divide-y divide-white/5 overflow-hidden rounded-xl border border-white/8">
                {visibleItems.map((item, index) => {
                    const current = getComfortLevel(item.proficiency);

                    return (
                        <div
                            key={index}
                            className="group flex items-center gap-3 bg-[#0c0b0f] px-3 py-3 hover:bg-[#111018]"
                        >
                            <input
                                type="text"
                                value={item.name}
                                onChange={(e) =>
                                    updateItem(index, { name: e.target.value })
                                }
                                className="flex-1 bg-transparent text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#4a4558]"
                                placeholder={placeholder}
                            />
                            <div className="flex items-center gap-1">
                                {COMFORT_LEVELS.map((lvl) => {
                                    const isActive =
                                        current.label === lvl.label;

                                    return (
                                        <button
                                            key={lvl.label}
                                            type="button"
                                            onClick={() =>
                                                updateItem(index, {
                                                    proficiency: lvl.set,
                                                })
                                            }
                                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition-all ${
                                                isActive
                                                    ? `${lvl.textClass} ${lvl.bgClass}`
                                                    : 'border-white/[0.07] text-[#3d3850] hover:border-white/15 hover:text-[#6f6a80]'
                                            }`}
                                        >
                                            {lvl.label}
                                        </button>
                                    );
                                })}
                            </div>
                            <button
                                type="button"
                                onClick={() => removeItem(index)}
                                className="grid size-6 shrink-0 place-items-center rounded-md text-[#6f6a80] opacity-0 transition-opacity group-hover:opacity-100 hover:text-crimson"
                            >
                                <Trash2 className="size-3.5" />
                            </button>
                        </div>
                    );
                })}
            </div>
            <button
                type="button"
                onClick={() => onChange([...visibleItems, blankPoolItem()])}
                className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-white/8 py-2 text-[12px] font-medium text-[#6f6a80] hover:border-white/20 hover:text-[#a8a2b6]"
            >
                <Plus className="size-3.5" />
                Add {placeholder.toLowerCase()}
            </button>
        </div>
    );
}

function ActivityChart({ data }: { data: ActivityMonth[] }) {
    const hasActivity = data.some((d) => d.timestamps > 0 || d.vods > 0);

    if (!hasActivity) {
        return <EmptyLine text="No review activity in the last 6 months." />;
    }

    const maxVal = Math.max(...data.flatMap((d) => [d.timestamps, d.vods]), 1);

    return (
        <div>
            <div className="mb-3 flex items-center gap-4">
                <span className="flex items-center gap-1.5 text-[11px] text-[#6f6a80]">
                    <span className="inline-block size-2 rounded-sm bg-crimson/70" />
                    Notes
                </span>
                <span className="flex items-center gap-1.5 text-[11px] text-[#6f6a80]">
                    <span className="inline-block size-2 rounded-sm bg-sky-400/50" />
                    VODs
                </span>
            </div>
            <div className="flex items-end gap-2">
                {data.map(({ month, timestamps, vods }) => {
                    const tsH = Math.round((timestamps / maxVal) * 48);
                    const vodH = Math.round((vods / maxVal) * 48);
                    const label = new Date(month + '-15').toLocaleDateString(
                        'en-US',
                        { month: 'short' },
                    );

                    return (
                        <div
                            key={month}
                            className="flex flex-1 flex-col items-center gap-1.5"
                        >
                            <div className="flex h-12 items-end gap-0.5">
                                <div
                                    title={`${timestamps} note${timestamps !== 1 ? 's' : ''}`}
                                    className="w-3 rounded-t-[3px] bg-crimson/70 transition-all"
                                    style={{
                                        height: Math.max(
                                            tsH,
                                            timestamps > 0 ? 3 : 0,
                                        ),
                                    }}
                                />
                                <div
                                    title={`${vods} VOD${vods !== 1 ? 's' : ''}`}
                                    className="w-3 rounded-t-[3px] bg-sky-400/50 transition-all"
                                    style={{
                                        height: Math.max(
                                            vodH,
                                            vods > 0 ? 3 : 0,
                                        ),
                                    }}
                                />
                            </div>
                            <span className="text-[9.5px] text-[#6f6a80]">
                                {label}
                            </span>
                        </div>
                    );
                })}
            </div>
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
