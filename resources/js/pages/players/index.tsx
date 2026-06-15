import { Head, Link } from '@inertiajs/react';
import { Play, UserRound, Zap } from 'lucide-react';
import { StudioNav } from '@/components/studio-nav';
import type { Player } from '@/types';

type Props = {
    players: Player[];
};

export default function PlayersIndex({ players }: Props) {
    return (
        <>
            <Head title="Players" />
            <div className="relative flex h-screen flex-col overflow-hidden bg-[#0c0b0f]">
                <StudioNav active="players" />

                <div className="relative z-[1] min-h-0 flex-1 overflow-auto">
                    <div className="p-7">
                        <div className="mb-6 flex items-end gap-5">
                            <div>
                                <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                                    Roster
                                </span>
                                <h1 className="mt-2 font-display text-[32px] leading-none font-bold whitespace-nowrap text-[#f4f1f7]">
                                    Players
                                </h1>
                                <p className="mt-2 text-[13px] text-[#a8a2b6]">
                                    {players.length} players in your roster
                                </p>
                            </div>
                        </div>

                        <div className="grid grid-cols-4 gap-4">
                            {players.map((player) => (
                                <Link
                                    key={player.id}
                                    href={`/players/${player.id}`}
                                    className="flex flex-col gap-4 rounded-[18px] border border-white/[0.08] bg-[#15131b] p-5"
                                >
                                    <div className="flex items-center gap-3">
                                        <span className="grid size-10 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-sm font-semibold text-white">
                                            {player.name[0]}
                                        </span>
                                        <div>
                                            <div className="text-[15px] font-semibold text-[#f4f1f7]">
                                                {player.name}
                                            </div>
                                            {player.handle && (
                                                <div className="text-[12.5px] text-[#a8a2b6]">
                                                    @{player.handle}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4 text-[12.5px] text-[#a8a2b6]">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Play className="size-3.5" />
                                            {player.vods_count} VODs
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <Zap className="size-3.5" />
                                            {player.primary_game ??
                                                'league_of_legends'}
                                        </span>
                                    </div>
                                    {player.notes && (
                                        <p className="line-clamp-2 text-[12.5px] text-[#6f6a80]">
                                            {player.notes}
                                        </p>
                                    )}
                                </Link>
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
            </div>
        </>
    );
}
