import { Link } from '@inertiajs/react';
import type { PropsWithChildren } from 'react';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { edit as editAppearance } from '@/routes/appearance';
import { edit as editProfile } from '@/routes/profile';
import { edit as editSecurity } from '@/routes/security';

const navItems = [
    { title: 'Profile', href: editProfile() },
    { title: 'Security', href: editSecurity() },
    { title: 'Appearance', href: editAppearance() },
];

export default function StudioSettingsLayout({ children }: PropsWithChildren) {
    const { isCurrentOrParentUrl } = useCurrentUrl();

    return (
        <div className="relative z-[1] flex-1 min-h-0 overflow-auto">
            <div className="mx-auto max-w-5xl p-7">
                <div className="mb-8">
                    <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fb2c4d]">
                        Account
                    </span>
                    <h1 className="mt-2 font-display text-[32px] font-bold leading-none text-[#f4f1f7]">
                        Settings
                    </h1>
                    <p className="mt-2 text-[13.5px] text-[#a8a2b6]">
                        Manage your profile and account settings
                    </p>
                </div>

                <div className="flex gap-10">
                    <aside className="w-44 shrink-0">
                        <nav className="flex flex-col gap-0.5">
                            {navItems.map((item) => (
                                <Link
                                    key={item.title}
                                    href={item.href}
                                    className={`rounded-lg px-3 py-2 text-[13px] font-medium transition-colors ${
                                        isCurrentOrParentUrl(item.href)
                                            ? 'bg-[rgba(251,44,77,0.14)] text-[#fb2c4d]'
                                            : 'text-[#a8a2b6] hover:bg-white/[0.04] hover:text-[#f4f1f7]'
                                    }`}
                                >
                                    {item.title}
                                </Link>
                            ))}
                        </nav>
                    </aside>

                    <div className="flex-1 max-w-xl">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
