import { Head } from '@inertiajs/react';
import { Calendar, Film, UserRound } from 'lucide-react';
import { StudioNav } from '@/components/studio-nav';
import type { ReviewSession } from '@/types';

type Props = {
    sessions: ReviewSession[];
};

export default function SessionsIndex({ sessions }: Props) {
    return (
        <>
            <Head title="Sessions" />
            <div className="relative flex h-screen flex-col overflow-hidden bg-[#0c0b0f]">
                <StudioNav active="sessions" />

                <div className="relative z-[1] flex-1 min-h-0 overflow-auto">
                    <div className="p-7">
                        <div className="flex items-end gap-5 mb-6">
                            <div>
                                <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fb2c4d]">
                                    Review workspace
                                </span>
                                <h1 className="mt-2 font-display text-[32px] font-bold leading-none text-[#f4f1f7] whitespace-nowrap">
                                    Sessions
                                </h1>
                                <p className="mt-2 text-[13px] text-[#a8a2b6]">
                                    {sessions.length} review sessions
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            {sessions.map((session) => (
                                <div
                                    key={session.id}
                                    className="flex flex-col gap-4 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                                >
                                    <div>
                                        <div className="text-[15px] font-semibold text-[#f4f1f7]">
                                            {session.title}
                                        </div>
                                        <div className="mt-1 text-[12.5px] text-[#a8a2b6]">
                                            {session.game ??
                                                'league_of_legends'}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 text-[12.5px] text-[#a8a2b6]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Film className="size-3.5" />
                                            {session.vods_count} VODs
                                        </span>
                                        {session.player && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <UserRound className="size-3.5" />
                                                {session.player.name}
                                            </span>
                                        )}
                                    </div>
                                    {session.last_reviewed_at && (
                                        <div className="flex items-center gap-1.5 text-[11px] text-[#6f6a80]">
                                            <Calendar className="size-3" />
                                            Last reviewed{' '}
                                            {new Date(
                                                session.last_reviewed_at,
                                            ).toLocaleDateString()}
                                        </div>
                                    )}
                                </div>
                            ))}

                            {sessions.length === 0 && (
                                <div className="col-span-full flex flex-col items-center justify-center rounded-[18px] border border-dashed border-white/[0.08] bg-[rgba(255,255,255,0.015)] py-16 text-center">
                                    <Calendar className="size-10 text-[#6f6a80]" />
                                    <div className="mt-4 text-[15px] font-semibold text-[#f4f1f7]">
                                        No sessions yet
                                    </div>
                                    <div className="mt-1 text-[13px] text-[#6f6a80]">
                                        Create a session when importing a VOD
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}
