import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRight,
    Clock3,
    Crosshair,
    Film,
    Layers3,
    LogIn,
    Pencil,
    Play,
    Upload,
    UserPlus,
    Users,
    Youtube,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { dashboard, login, register } from '@/routes';

export default function Welcome() {
    const { auth } = usePage().props;
    const primaryHref = auth.user ? dashboard() : login();

    return (
        <>
            <Head title="Crimson Forge" />
            <main className="min-h-screen bg-zinc-950 text-zinc-50">
                <header className="mx-auto flex w-full max-w-7xl items-center justify-between px-5 py-5">
                    <Link
                        href={primaryHref}
                        className="flex items-center gap-3 font-semibold tracking-tight"
                    >
                        <span className="flex size-9 items-center justify-center rounded-md bg-emerald-500 text-zinc-950">
                            <Film className="size-5" />
                        </span>
                        <span>Crimson Forge</span>
                    </Link>

                    <nav className="flex items-center gap-2">
                        {auth.user ? (
                            <Button asChild>
                                <Link href={dashboard()}>
                                    Open Library
                                    <ArrowRight />
                                </Link>
                            </Button>
                        ) : (
                            <>
                                <Button
                                    variant="ghost"
                                    asChild
                                    className="text-zinc-100 hover:bg-zinc-800 hover:text-white"
                                >
                                    <Link href={login()}>
                                        <LogIn />
                                        Log in
                                    </Link>
                                </Button>
                                <Button asChild>
                                    <Link href={register()}>
                                        <UserPlus />
                                        Register
                                    </Link>
                                </Button>
                            </>
                        )}
                    </nav>
                </header>

                <section className="mx-auto grid min-h-[calc(100vh-80px)] w-full max-w-7xl items-center gap-8 px-5 pb-10 lg:grid-cols-[0.9fr_1.1fr]">
                    <div className="max-w-2xl">
                        <p className="mb-4 inline-flex items-center gap-2 rounded-md border border-emerald-400/30 bg-emerald-400/10 px-3 py-1 text-sm text-emerald-200">
                            <Crosshair className="size-4" />
                            Personal coaching review workspace
                        </p>
                        <h1 className="text-4xl font-semibold tracking-tight text-balance md:text-6xl">
                            Review VODs like a coach, not a video folder.
                        </h1>
                        <p className="mt-5 max-w-xl text-base leading-7 text-zinc-300 md:text-lg">
                            Upload match footage, import YouTube VODs, mark
                            timestamps, draw over key moments, and keep League
                            references close while you review players.
                        </p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            <Button size="lg" asChild>
                                <Link href={primaryHref}>
                                    {auth.user
                                        ? 'Open VOD Library'
                                        : 'Start Reviewing'}
                                    <ArrowRight />
                                </Link>
                            </Button>
                            {!auth.user && (
                                <Button
                                    size="lg"
                                    variant="outline"
                                    asChild
                                    className="border-zinc-700 bg-transparent text-zinc-100 hover:bg-zinc-800 hover:text-white"
                                >
                                    <Link href={register()}>
                                        Create Account
                                    </Link>
                                </Button>
                            )}
                        </div>
                    </div>

                    <div className="min-w-0 rounded-lg border border-zinc-800 bg-zinc-900 shadow-2xl shadow-black/40">
                        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3">
                            <div className="flex items-center gap-2">
                                <span className="size-2.5 rounded-full bg-red-400" />
                                <span className="size-2.5 rounded-full bg-amber-400" />
                                <span className="size-2.5 rounded-full bg-emerald-400" />
                            </div>
                            <span className="text-xs text-zinc-400">
                                League review · Dragon setup
                            </span>
                        </div>

                        <div className="grid gap-0 lg:grid-cols-[minmax(0,1fr)_280px]">
                            <div className="p-4">
                                <div className="relative aspect-video overflow-hidden rounded-md bg-zinc-950">
                                    <div className="absolute inset-0 bg-[linear-gradient(135deg,#172554_0%,#14532d_48%,#3f1d1d_100%)] opacity-90" />
                                    <div className="absolute inset-x-10 top-10 h-px rotate-[-18deg] bg-emerald-300/50" />
                                    <div className="absolute bottom-12 left-16 size-8 rounded-full border-2 border-cyan-200 bg-cyan-400/30" />
                                    <div className="absolute top-16 right-28 size-10 rounded-full border-2 border-red-200 bg-red-400/30" />
                                    <div className="absolute right-16 bottom-20 h-20 w-28 rounded-[50%] border-2 border-amber-300/80" />
                                    <div className="absolute top-[42%] left-[43%] size-7 rounded-full bg-red-500 shadow-[0_0_28px_rgba(239,68,68,0.9)]" />
                                    <div className="absolute inset-x-0 bottom-0 flex items-center gap-3 bg-black/70 px-4 py-3">
                                        <Button size="icon" className="size-8">
                                            <Play className="size-4" />
                                        </Button>
                                        <div className="h-2 flex-1 rounded-full bg-zinc-700">
                                            <div className="h-2 w-[42%] rounded-full bg-emerald-400" />
                                        </div>
                                        <span className="text-xs text-zinc-300">
                                            12:48
                                        </span>
                                    </div>
                                </div>

                                <div className="mt-3 flex flex-wrap gap-2">
                                    {[
                                        ['Draw', Pencil],
                                        ['Laser', Crosshair],
                                        ['Timestamp', Clock3],
                                        ['League Assets', Layers3],
                                    ].map(([label, Icon]) => (
                                        <span
                                            key={label as string}
                                            className="inline-flex items-center gap-2 rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300"
                                        >
                                            <Icon className="size-4" />
                                            {label as string}
                                        </span>
                                    ))}
                                </div>
                            </div>

                            <aside className="border-t border-zinc-800 p-4 lg:border-t-0 lg:border-l">
                                <h2 className="text-sm font-medium text-zinc-200">
                                    Session Notes
                                </h2>
                                <div className="mt-3 grid gap-2">
                                    {[
                                        [
                                            '04:12',
                                            'Wave state before first roam',
                                        ],
                                        [
                                            '12:48',
                                            'Dragon setup starts too late',
                                        ],
                                        [
                                            '18:03',
                                            'Reset timing after Baron vision',
                                        ],
                                    ].map(([time, note]) => (
                                        <div
                                            key={time}
                                            className="rounded-md border border-zinc-800 bg-zinc-950/60 p-3"
                                        >
                                            <div className="flex items-center justify-between gap-2">
                                                <span className="text-sm font-medium text-emerald-300">
                                                    {time}
                                                </span>
                                                <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                                                    macro
                                                </span>
                                            </div>
                                            <p className="mt-1 text-sm text-zinc-300">
                                                {note}
                                            </p>
                                        </div>
                                    ))}
                                </div>

                                <div className="mt-4 grid grid-cols-3 gap-2 text-center text-xs text-zinc-400">
                                    <div className="rounded-md border border-zinc-800 p-2">
                                        <Upload className="mx-auto mb-1 size-4" />
                                        Upload
                                    </div>
                                    <div className="rounded-md border border-zinc-800 p-2">
                                        <Youtube className="mx-auto mb-1 size-4" />
                                        YouTube
                                    </div>
                                    <div className="rounded-md border border-zinc-800 p-2">
                                        <Users className="mx-auto mb-1 size-4" />
                                        Invite
                                    </div>
                                </div>
                            </aside>
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
