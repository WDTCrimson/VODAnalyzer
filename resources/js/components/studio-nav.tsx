import { Link, router, usePage } from '@inertiajs/react';
import {
    Bell,
    Calendar,
    ChevronDown,
    Film,
    LayoutGrid,
    LogOut,
    Search,
    Settings,
    Users,
    Zap,
} from 'lucide-react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { dashboard } from '@/routes';
import type { Auth } from '@/types';

type Tab = {
    id: string;
    icon: React.ReactNode;
    label: string;
    href: string;
};

const tabs: Tab[] = [
    {
        id: 'dashboard',
        icon: <LayoutGrid className="size-4" />,
        label: 'Dashboard',
        href: '/dashboard',
    },
    {
        id: 'library',
        icon: <Film className="size-4" />,
        label: 'Library',
        href: '/vods',
    },
    {
        id: 'players',
        icon: <Users className="size-4" />,
        label: 'Players',
        href: '/players',
    },
    {
        id: 'sessions',
        icon: <Calendar className="size-4" />,
        label: 'Sessions',
        href: '/sessions',
    },
];

function resolveActive(component: string): string {
    if (component === 'dashboard') {
        return 'dashboard';
    }

    if (component.startsWith('vods/')) {
        return 'library';
    }

    if (component.startsWith('players/')) {
        return 'players';
    }

    if (component.startsWith('sessions/')) {
        return 'sessions';
    }

    return '';
}

function initials(name: string): string {
    return name
        .split(' ')
        .map((n) => n[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
}

export function StudioNav() {
    const { component, props } = usePage<{ auth: Auth }>();
    const active = resolveActive(component);
    const user = props.auth.user;

    return (
        <div className="relative z-10 flex items-center gap-4 border-b border-white/[0.08] px-7 py-4">
            <Link href={dashboard()} className="flex items-center gap-2.5">
                <span className="flex size-7.5 items-center justify-center rounded-lg bg-gradient-to-br from-[#ff5d75] to-[#fb2c4d] text-white shadow-lg shadow-[#fb2c4d]/45">
                    <Zap className="size-4" />
                </span>
                <span className="text-[15px] font-semibold text-[#f4f1f7]">
                    Crimson<span className="text-crimson">Forge</span>
                </span>
            </Link>

            <div className="ml-2 flex gap-0.5 rounded-xl border border-white/[0.08] bg-[#15131b] p-1">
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
                        className="h-9 w-56 rounded-xl border border-white/[0.08] bg-[#15131b] pr-3 pl-9 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                    />
                </div>

                {/* Notifications */}
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                        <button className="grid size-9.5 place-items-center rounded-xl border border-white/[0.08] bg-[#15131b] text-[#a8a2b6] transition-colors hover:text-[#f4f1f7]">
                            <Bell className="size-4" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        className="w-72 border-white/8 bg-surface text-[#f4f1f7] shadow-xl shadow-black/50"
                    >
                        <div className="px-3 py-2.5">
                            <div className="text-[13px] font-semibold text-[#f4f1f7]">
                                Notifications
                            </div>
                        </div>
                        <DropdownMenuSeparator className="bg-white/6" />
                        <div className="flex flex-col items-center justify-center py-8 text-center">
                            <Bell className="mb-2 size-6 text-[#3d3749]" />
                            <p className="text-[12.5px] text-[#6f6a80]">
                                No notifications yet
                            </p>
                        </div>
                    </DropdownMenuContent>
                </DropdownMenu>

                {/* Account */}
                <DropdownMenu modal={false}>
                    <DropdownMenuTrigger asChild>
                        <button className="flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#15131b] py-1 pr-3 pl-1 transition-colors hover:border-white/20">
                            <span className="grid size-7 place-items-center rounded-full bg-gradient-to-br from-[#ff8094] to-[#fb2c4d] text-[11px] font-semibold text-white">
                                {initials(user.name)}
                            </span>
                            <span className="text-[13px] font-semibold text-[#f4f1f7]">
                                {user.name}
                            </span>
                            <ChevronDown className="size-3.5 text-[#6f6a80]" />
                        </button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="end"
                        className="min-w-52 border-white/8 bg-surface text-[#f4f1f7] shadow-xl shadow-black/50"
                    >
                        <div className="px-3 py-2.5">
                            <div className="text-[13px] font-semibold text-[#f4f1f7]">
                                {user.name}
                            </div>
                            <div className="mt-0.5 text-[11px] text-[#6f6a80]">
                                {user.email}
                            </div>
                        </div>
                        <DropdownMenuSeparator className="bg-white/6" />
                        <DropdownMenuItem
                            asChild
                            className="cursor-pointer gap-2 text-[12.5px] text-[#a8a2b6] focus:bg-white/6 focus:text-[#f4f1f7]"
                        >
                            <Link href="/settings/profile">
                                <Settings className="size-3.5" />
                                Settings
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator className="bg-white/6" />
                        <DropdownMenuItem
                            onClick={() => router.post('/logout')}
                            className="cursor-pointer gap-2 text-[12.5px] text-[#a8a2b6] focus:bg-white/6 focus:text-[#f4f1f7]"
                        >
                            <LogOut className="size-3.5" />
                            Log out
                        </DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    );
}
