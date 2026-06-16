import { Link, usePage } from '@inertiajs/react';
import {
    Bell,
    Calendar,
    ChevronDown,
    Film,
    LayoutGrid,
    Search,
    Users,
    Zap,
} from 'lucide-react';
import { dashboard } from '@/routes';

type Tab = {
    id: string;
    icon: React.ReactNode;
    label: string;
    href: string;
};

const tabs: Tab[] = [
    { id: 'dashboard', icon: <LayoutGrid className="size-4" />, label: 'Dashboard', href: '/dashboard' },
    { id: 'library', icon: <Film className="size-4" />, label: 'Library', href: '/vods' },
    { id: 'players', icon: <Users className="size-4" />, label: 'Players', href: '/players' },
    { id: 'sessions', icon: <Calendar className="size-4" />, label: 'Sessions', href: '/sessions' },
];

function resolveActive(component: string): string {
    if (component === 'dashboard') return 'dashboard';
    if (component.startsWith('vods/')) return 'library';
    if (component.startsWith('players/')) return 'players';
    if (component.startsWith('sessions/')) return 'sessions';
    return '';
}

export function StudioNav() {
    const { component } = usePage();
    const active = resolveActive(component);
    return (
        <div className="relative z-10 flex items-center gap-4 border-b border-white/[0.08] px-7 py-4">
            <Link href={dashboard()} className="flex items-center gap-2.5">
                <span className="flex size-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff5d75] to-[#fb2c4d] text-white shadow-lg shadow-[#fb2c4d]/45">
                    <Zap className="size-4" />
                </span>
                <span className="text-[15px] font-semibold text-[#f4f1f7]">
                    VOD<span className="text-[#fb2c4d]">Analyzer</span>
                </span>
            </Link>

            <div className="flex gap-0.5 rounded-xl border border-white/[0.08] bg-[#15131b] p-1 ml-2">
                {tabs.map((t) => (
                    <Link
                        key={t.id}
                        href={t.href}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors ${
                            active === t.id
                                ? 'bg-[rgba(251,44,77,0.14)] text-[#fb2c4d]'
                                : 'text-[#a8a2b6] hover:text-[#f4f1f7]'
                        }`}
                    >
                        {t.icon}
                        {t.label}
                    </Link>
                ))}
            </div>

            <div className="ml-auto flex items-center gap-3">
                <div className="relative flex items-center">
                    <Search className="pointer-events-none absolute left-3.5 size-4 text-[#6f6a80]" />
                    <input
                        type="text"
                        placeholder="Search VODs, players…"
                        className="h-9 w-56 rounded-xl border border-white/[0.08] bg-[#15131b] pl-9 pr-3 text-[13px] text-[#f4f1f7] placeholder:text-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.32)]"
                    />
                </div>
                <button className="grid size-9.5 place-items-center rounded-xl border border-white/[0.08] bg-[#15131b] text-[#a8a2b6] hover:text-[#f4f1f7]">
                    <Bell className="size-4" />
                </button>
                <button className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#15131b] py-1 pr-3 pl-1">
                    <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                        KH
                    </span>
                    <span className="text-[13px] font-semibold text-[#f4f1f7]">Coach Hwang</span>
                    <ChevronDown className="size-3.5 text-[#6f6a80]" />
                </button>
            </div>
        </div>
    );
}
