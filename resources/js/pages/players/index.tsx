import { Head, Link, useForm, usePage } from '@inertiajs/react';
import {
    GraduationCap,
    KeyRound,
    MoreHorizontal,
    Play,
    Plus,
    Trash2,
    UserRound,
    X,
    Zap,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent, ReactNode } from 'react';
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
import type { Player, Student } from '@/types';

type Props = {
    players: Player[];
    students: Student[];
    flash?: {
        success?: string;
        error?: string;
    };
};

export default function PlayersIndex({ players, students }: Props) {
    const { flash } = usePage<Props>().props;
    const studentByName = new Map(students.map((s) => [s.name, s]));
    const [showAddStudent, setShowAddStudent] = useState(false);
    const studentForm = useForm({
        name: '',
        email: '',
        password: '',
    });

    function submitStudent(event: FormEvent) {
        event.preventDefault();

        studentForm.post('/students', {
            preserveScroll: true,
            onSuccess: () => {
                studentForm.reset();
                setShowAddStudent(false);
            },
        });
    }

    return (
        <>
            <Head title="Players" />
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
                                Roster
                            </span>
                            <h1 className="mt-2 font-display text-[32px] leading-none font-bold whitespace-nowrap text-[#f4f1f7]">
                                Players
                            </h1>
                            <p className="mt-2 text-[13px] text-[#a8a2b6]">
                                {players.length} players in your roster ·{' '}
                                {students.length} student accounts
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setShowAddStudent(true)}
                            className="ml-auto inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d]"
                        >
                            <Plus className="size-4" />
                            New student
                        </button>
                    </div>

                    {showAddStudent && (
                        <form
                            onSubmit={submitStudent}
                            className="mb-5 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                        >
                            <div className="mb-4 flex items-center gap-3">
                                <span className="grid size-9 place-items-center rounded-[11px] bg-[rgba(251,44,77,0.14)] text-[#fb2c4d]">
                                    <GraduationCap className="size-4" />
                                </span>
                                <div>
                                    <div className="text-[15px] font-semibold text-[#f4f1f7]">
                                        Create student account
                                    </div>
                                    <div className="text-[12.5px] text-[#a8a2b6]">
                                        Adds login credentials and a roster
                                        profile.
                                    </div>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setShowAddStudent(false)}
                                    className="ml-auto grid size-8 place-items-center rounded-full text-[#6f6a80] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                                >
                                    <X className="size-4" />
                                </button>
                            </div>
                            <div className="grid grid-cols-[1fr_1fr_1fr_auto] items-end gap-3">
                                <Field
                                    label="Name"
                                    error={studentForm.errors.name}
                                >
                                    <input
                                        type="text"
                                        value={studentForm.data.name}
                                        onChange={(event) =>
                                            studentForm.setData(
                                                'name',
                                                event.target.value,
                                            )
                                        }
                                        className={inputClass}
                                        required
                                    />
                                </Field>
                                <Field
                                    label="Email"
                                    error={studentForm.errors.email}
                                >
                                    <input
                                        type="email"
                                        value={studentForm.data.email}
                                        onChange={(event) =>
                                            studentForm.setData(
                                                'email',
                                                event.target.value,
                                            )
                                        }
                                        className={inputClass}
                                        required
                                    />
                                </Field>
                                <Field
                                    label="Password"
                                    error={studentForm.errors.password}
                                >
                                    <input
                                        type="text"
                                        value={studentForm.data.password}
                                        onChange={(event) =>
                                            studentForm.setData(
                                                'password',
                                                event.target.value,
                                            )
                                        }
                                        className={inputClass}
                                        placeholder="Auto or custom"
                                    />
                                </Field>
                                <button
                                    type="submit"
                                    disabled={studentForm.processing}
                                    className="inline-flex h-9 items-center justify-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 text-[13px] font-semibold whitespace-nowrap text-white disabled:opacity-50"
                                >
                                    {studentForm.processing
                                        ? 'Creating...'
                                        : 'Create'}
                                </button>
                            </div>
                        </form>
                    )}

                    <style>{`
                            @keyframes cardFadeIn {
                                from { opacity: 0; transform: translateY(8px); }
                                to   { opacity: 1; transform: translateY(0); }
                            }
                        `}</style>
                    <div className="grid grid-cols-4 gap-4">
                        {players.map((player, i) => (
                            <PlayerCard
                                key={player.id}
                                player={player}
                                student={studentByName.get(player.name)}
                                index={i}
                            />
                        ))}

                        {players.length === 0 && (
                            <div className="col-span-full flex flex-col items-center justify-center rounded-[18px] border border-dashed border-white/[0.08] bg-[rgba(255,255,255,0.015)] py-16 text-center">
                                <UserRound className="size-10 text-[#6f6a80]" />
                                <div className="mt-4 text-[15px] font-semibold text-[#f4f1f7]">
                                    No players yet
                                </div>
                                <div className="mt-1 text-[13px] text-[#6f6a80]">
                                    Add a player when importing a VOD
                                </div>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

const inputClass =
    'h-9 rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]';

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
            <span className="text-[12.5px] font-medium text-[#a8a2b6]">
                {label}
            </span>
            {children}
            {error && (
                <span className="text-[12px] text-[#fb2c4d]">{error}</span>
            )}
        </label>
    );
}

function PlayerCard({
    player,
    student,
    index,
}: {
    player: Player;
    student?: Student;
    index: number;
}) {
    const [showResetDialog, setShowResetDialog] = useState(false);
    const [showDeleteDialog, setShowDeleteDialog] = useState(false);
    const resetForm = useForm({ password: '' });
    const deleteForm = useForm({});

    function submitReset(event: FormEvent) {
        event.preventDefault();

        if (!student) {
            return;
        }

        resetForm.post(`/students/${student.id}/password`, {
            preserveScroll: true,
            onSuccess: () => {
                resetForm.reset();
                setShowResetDialog(false);
            },
        });
    }

    function deleteStudent() {
        if (!student) {
            return;
        }

        deleteForm.delete(`/students/${student.id}`, {
            preserveScroll: true,
            onSuccess: () => setShowDeleteDialog(false),
        });
    }

    return (
        <>
            <div
                className="group relative flex flex-col gap-4 rounded-[18px] border border-white/8 bg-surface p-5 opacity-0 transition hover:-translate-y-0.5 hover:border-crimson-line"
                style={{
                    animation: 'cardFadeIn 0.35s ease forwards',
                    animationDelay: `${index * 55}ms`,
                }}
            >
                <Link
                    href={`/players/${player.id}`}
                    className="absolute inset-0 z-1 rounded-[18px]"
                />
                <div className="relative flex items-center gap-3">
                    <span className="grid size-10 place-items-center rounded-full bg-linear-to-br from-[#ff8094] to-crimson text-sm font-semibold text-white">
                        {player.name[0]}
                    </span>
                    <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-semibold text-[#f4f1f7]">
                            {player.name}
                        </div>
                        {player.handle && (
                            <div className="text-[12.5px] text-[#a8a2b6]">
                                @{player.handle}
                            </div>
                        )}
                    </div>
                    {student && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <button className="relative z-10 grid size-7 place-items-center rounded-md text-[#6f6a80] opacity-0 transition-opacity group-hover:opacity-100 hover:bg-white/6 hover:text-[#a8a2b6]">
                                    <MoreHorizontal className="size-4" />
                                </button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent
                                align="end"
                                className="min-w-39.5 border-white/8 bg-surface text-[#f4f1f7] shadow-xl shadow-black/50"
                            >
                                <DropdownMenuItem
                                    onClick={() => setShowResetDialog(true)}
                                    className="cursor-pointer gap-2 text-[12.5px] text-[#a8a2b6] focus:bg-white/6 focus:text-[#f4f1f7]"
                                >
                                    <KeyRound className="size-3.5" />
                                    Reset password
                                </DropdownMenuItem>
                                <DropdownMenuSeparator className="bg-white/6" />
                                <DropdownMenuItem
                                    onClick={() => setShowDeleteDialog(true)}
                                    className="cursor-pointer gap-2 text-[12.5px] text-crimson focus:bg-[rgba(251,44,77,0.08)] focus:text-crimson"
                                >
                                    <Trash2 className="size-3.5" />
                                    Delete account
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}
                </div>
                <div className="relative flex items-center gap-4 text-[12.5px] text-[#a8a2b6]">
                    <span className="inline-flex items-center gap-1.5">
                        <Play className="size-3.5" />
                        {player.vods_count} VODs
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <Zap className="size-3.5" />
                        {player.primary_game ?? 'league_of_legends'}
                    </span>
                </div>
                {player.notes && (
                    <p className="relative line-clamp-2 text-[12.5px] text-[#6f6a80]">
                        {player.notes}
                    </p>
                )}
            </div>

            {student && (
                <>
                    <Dialog
                        open={showResetDialog}
                        onOpenChange={(open) => {
                            if (!open) {
                                setShowResetDialog(false);
                                resetForm.reset();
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
                                        {student.name}
                                    </strong>
                                    . They'll be asked to set their own on next
                                    login.
                                </DialogDescription>
                            </DialogHeader>
                            <form onSubmit={submitReset} className="space-y-3">
                                <div>
                                    <label className="mb-1 block text-[11px] font-medium text-[#a8a2b6]">
                                        New password
                                    </label>
                                    <input
                                        type="text"
                                        value={resetForm.data.password}
                                        onChange={(e) =>
                                            resetForm.setData(
                                                'password',
                                                e.target.value,
                                            )
                                        }
                                        className="w-full rounded-lg border border-white/8 bg-[#0c0b0f] px-3 py-2 text-[13px] text-[#f4f1f7] placeholder-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.4)]"
                                        placeholder="Min. 8 characters"
                                        required
                                        minLength={8}
                                    />
                                    {resetForm.errors.password && (
                                        <p className="mt-1 text-[11px] text-crimson">
                                            {resetForm.errors.password}
                                        </p>
                                    )}
                                </div>
                                <div className="flex justify-end gap-2 pt-1">
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowResetDialog(false);
                                            resetForm.reset();
                                        }}
                                        className="rounded-full border border-white/8 px-3.5 py-1.5 text-[12px] font-medium text-[#a8a2b6] hover:bg-white/4 hover:text-[#f4f1f7]"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={resetForm.processing}
                                        className="inline-flex items-center gap-1.5 rounded-full bg-linear-to-br from-[#ff4d68] to-crimson px-4 py-1.5 text-[12px] font-semibold text-white disabled:opacity-50"
                                    >
                                        {resetForm.processing
                                            ? 'Saving…'
                                            : 'Save password'}
                                    </button>
                                </div>
                            </form>
                        </DialogContent>
                    </Dialog>

                    <Dialog
                        open={showDeleteDialog}
                        onOpenChange={(open) => {
                            if (!open) {
                                setShowDeleteDialog(false);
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
                                        {student.name}
                                    </strong>
                                    's account and all associated data. This
                                    cannot be undone.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="flex justify-end gap-2">
                                <button
                                    type="button"
                                    onClick={() => setShowDeleteDialog(false)}
                                    className="rounded-full border border-white/8 px-3.5 py-1.5 text-[12px] font-medium text-[#a8a2b6] hover:bg-white/4 hover:text-[#f4f1f7]"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    disabled={deleteForm.processing}
                                    onClick={deleteStudent}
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
            )}
        </>
    );
}
