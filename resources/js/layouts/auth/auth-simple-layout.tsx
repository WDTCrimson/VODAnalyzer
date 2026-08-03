import { Link } from '@inertiajs/react';
import { Film } from 'lucide-react';
import AppLogoIcon from '@/components/app-logo-icon';
import { home } from '@/routes';
import type { AuthLayoutProps } from '@/types';

export default function AuthSimpleLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    return (
        <div className="flex min-h-svh bg-background">
            {/* Left branding panel */}
            <div className="relative hidden overflow-hidden border-r border-white/[0.06] bg-[#0d0b12] lg:flex lg:w-[460px] lg:flex-col lg:items-start lg:justify-between lg:p-12">
                <div className="pointer-events-none absolute inset-0">
                    <div className="absolute top-1/2 left-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#fb2c4d] opacity-[0.07] blur-[130px]" />
                </div>

                <Link
                    href={home()}
                    className="relative flex items-center gap-3 tracking-tight"
                >
                    <span className="flex size-9 items-center justify-center rounded-md bg-gradient-to-br from-[#ff4d68] to-[#e11d48]">
                        <AppLogoIcon className="size-5 fill-white" />
                    </span>
                    <span className="font-display text-lg font-semibold text-foreground">
                        Crimson Forge
                    </span>
                </Link>

                <div className="relative">
                    <p className="mb-4 inline-flex items-center gap-2 rounded-md border border-[rgba(251,44,77,0.3)] bg-[rgba(251,44,77,0.1)] px-3 py-1 text-[12px] font-medium text-[#fb2c4d]">
                        <Film className="size-3.5" />
                        Personal coaching review workspace
                    </p>
                    <h2 className="font-display text-[30px] leading-tight font-bold text-foreground">
                        Review VODs like a coach, not a video folder.
                    </h2>
                    <p className="mt-4 text-[13.5px] leading-6 text-muted-foreground">
                        Upload match footage, import YouTube VODs, mark
                        timestamps, and keep your reviews organized in one
                        place.
                    </p>
                </div>

                <p className="relative text-[11px] text-muted-foreground/40">
                    © 2026 Crimson Forge
                </p>
            </div>

            {/* Right form panel */}
            <div className="relative flex flex-1 flex-col items-center justify-center p-6 md:p-10">
                <div className="pointer-events-none absolute inset-0">
                    <div className="absolute top-1/3 left-1/2 h-[350px] w-[350px] -translate-x-1/2 rounded-full bg-[#fb2c4d] opacity-[0.04] blur-[100px]" />
                </div>

                {/* Mobile logo */}
                <Link
                    href={home()}
                    className="relative mb-8 flex items-center gap-3 tracking-tight lg:hidden"
                >
                    <span className="flex size-8 items-center justify-center rounded-md bg-gradient-to-br from-[#ff4d68] to-[#e11d48]">
                        <AppLogoIcon className="size-4 fill-white" />
                    </span>
                    <span className="font-display text-base font-semibold text-foreground">
                        Crimson Forge
                    </span>
                </Link>

                <div className="relative w-full max-w-sm">
                    <div className="mb-6">
                        <h1 className="font-display text-2xl font-bold text-foreground">
                            {title}
                        </h1>
                        <p className="mt-1.5 text-sm text-muted-foreground">
                            {description}
                        </p>
                    </div>

                    <div className="rounded-xl border border-white/[0.08] bg-card p-6">
                        {children}
                    </div>
                </div>
            </div>
        </div>
    );
}
