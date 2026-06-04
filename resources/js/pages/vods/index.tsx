import { Head, Link, useForm } from '@inertiajs/react';
import {
    CalendarClock,
    Download,
    FileVideo,
    Play,
    Plus,
    Search,
    UserRound,
    Youtube,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import type { Player, ReviewSession, VodSummary } from '@/types';

type Props = {
    players: Player[];
    sessions: ReviewSession[];
    vods: VodSummary[];
    latestLeagueVersion?: string | null;
};

const sourceLabels = {
    local: 'Local file',
    youtube_embed: 'YouTube embed',
    youtube_download: 'YouTube download',
};

export default function VodIndex({
    players,
    sessions,
    vods,
    latestLeagueVersion,
}: Props) {
    const [query, setQuery] = useState('');
    const [playerFilter, setPlayerFilter] = useState('all');
    const form = useForm<{
        title: string;
        source_type: 'local' | 'youtube_embed' | 'youtube_download';
        game: string;
        player_id: string;
        player_name: string;
        review_session_id: string;
        youtube_url: string;
        video: File | null;
    }>({
        title: '',
        source_type: 'local',
        game: 'league_of_legends',
        player_id: '',
        player_name: '',
        review_session_id: '',
        youtube_url: '',
        video: null,
    });

    const filteredVods = useMemo(() => {
        return vods.filter((vod) => {
            const matchesQuery = [
                vod.title,
                vod.player?.name,
                vod.player?.handle,
            ]
                .filter(Boolean)
                .some((value) =>
                    value?.toLowerCase().includes(query.toLowerCase()),
                );
            const matchesPlayer =
                playerFilter === 'all' ||
                String(vod.player?.id ?? '') === playerFilter;

            return matchesQuery && matchesPlayer;
        });
    }, [playerFilter, query, vods]);

    function submit(event: FormEvent) {
        event.preventDefault();

        form.transform((data) => ({
            title: data.title,
            source_type: data.source_type,
            game: data.game,
            player_id: data.player_id,
            player_name: data.player_name,
            review_session_id: data.review_session_id,
            ...(data.source_type === 'local'
                ? { video: data.video }
                : { youtube_url: data.youtube_url }),
        }));

        form.post('/vods', {
            forceFormData: form.data.source_type === 'local',
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="VOD Library" />
            <main className="flex h-full min-h-screen flex-col gap-4 p-4">
                <section className="grid gap-4 xl:grid-cols-[360px_minmax(0,1fr)]">
                    <Card className="rounded-lg">
                        <CardHeader>
                            <CardTitle>Import VOD</CardTitle>
                            <CardDescription>
                                Upload a file or attach a YouTube VOD to your
                                review library.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            <form className="grid gap-4" onSubmit={submit}>
                                <div className="rounded-md border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-sm text-amber-900 dark:text-amber-200">
                                    Large local uploads need PHP to run with a
                                    raised upload limit. The project dev command
                                    now starts PHP with a 20 GB limit.
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="title">Title</Label>
                                    <Input
                                        id="title"
                                        value={form.data.title}
                                        onChange={(event) =>
                                            form.setData(
                                                'title',
                                                event.target.value,
                                            )
                                        }
                                    />
                                    {form.errors.title && (
                                        <p className="text-sm text-destructive">
                                            {form.errors.title}
                                        </p>
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label>Source</Label>
                                    <Select
                                        value={form.data.source_type}
                                        onValueChange={(value) =>
                                            form.setData(
                                                'source_type',
                                                value as typeof form.data.source_type,
                                            )
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="local">
                                                Local file
                                            </SelectItem>
                                            <SelectItem value="youtube_embed">
                                                YouTube embed
                                            </SelectItem>
                                            <SelectItem value="youtube_download">
                                                YouTube download
                                            </SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>

                                {form.data.source_type === 'local' ? (
                                    <div className="grid gap-2">
                                        <Label htmlFor="video">
                                            Video file
                                        </Label>
                                        <Input
                                            id="video"
                                            type="file"
                                            accept="video/*"
                                            onChange={(event) =>
                                                form.setData(
                                                    'video',
                                                    event.target.files?.[0] ??
                                                        null,
                                                )
                                            }
                                        />
                                        {form.errors.video && (
                                            <p className="text-sm text-destructive">
                                                {form.errors.video}
                                            </p>
                                        )}
                                    </div>
                                ) : (
                                    <div className="grid gap-2">
                                        <Label htmlFor="youtube_url">
                                            YouTube URL
                                        </Label>
                                        <Input
                                            id="youtube_url"
                                            value={form.data.youtube_url}
                                            onChange={(event) =>
                                                form.setData(
                                                    'youtube_url',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                        {form.errors.youtube_url && (
                                            <p className="text-sm text-destructive">
                                                {form.errors.youtube_url}
                                            </p>
                                        )}
                                    </div>
                                )}

                                <div className="grid gap-2">
                                    <Label>Player</Label>
                                    <Select
                                        value={form.data.player_id || 'new'}
                                        onValueChange={(value) =>
                                            form.setData(
                                                'player_id',
                                                value === 'new' ? '' : value,
                                            )
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="new">
                                                New or unassigned
                                            </SelectItem>
                                            {players.map((player) => (
                                                <SelectItem
                                                    key={player.id}
                                                    value={String(player.id)}
                                                >
                                                    {player.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    {!form.data.player_id && (
                                        <Input
                                            placeholder="New player name"
                                            value={form.data.player_name}
                                            onChange={(event) =>
                                                form.setData(
                                                    'player_name',
                                                    event.target.value,
                                                )
                                            }
                                        />
                                    )}
                                </div>

                                <div className="grid gap-2">
                                    <Label>Review session</Label>
                                    <Select
                                        value={
                                            form.data.review_session_id ||
                                            'none'
                                        }
                                        onValueChange={(value) =>
                                            form.setData(
                                                'review_session_id',
                                                value === 'none' ? '' : value,
                                            )
                                        }
                                    >
                                        <SelectTrigger>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">
                                                No session
                                            </SelectItem>
                                            {sessions.map((session) => (
                                                <SelectItem
                                                    key={session.id}
                                                    value={String(session.id)}
                                                >
                                                    {session.title}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    <Plus />
                                    Add VOD
                                </Button>
                            </form>
                        </CardContent>
                    </Card>

                    <section className="flex min-w-0 flex-col gap-4">
                        <div className="flex flex-col gap-3 rounded-lg border bg-card p-4 md:flex-row md:items-center md:justify-between">
                            <div>
                                <h1 className="text-xl font-semibold">
                                    VOD Library
                                </h1>
                                <p className="text-sm text-muted-foreground">
                                    {vods.length} VODs · {players.length}{' '}
                                    players · League assets{' '}
                                    {latestLeagueVersion ?? 'not synced'}
                                </p>
                            </div>
                            <div className="flex gap-2">
                                <div className="relative min-w-56">
                                    <Search className="pointer-events-none absolute top-2.5 left-2 size-4 text-muted-foreground" />
                                    <Input
                                        className="pl-8"
                                        placeholder="Search VODs"
                                        value={query}
                                        onChange={(event) =>
                                            setQuery(event.target.value)
                                        }
                                    />
                                </div>
                                <Select
                                    value={playerFilter}
                                    onValueChange={setPlayerFilter}
                                >
                                    <SelectTrigger className="w-44">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">
                                            All players
                                        </SelectItem>
                                        {players.map((player) => (
                                            <SelectItem
                                                key={player.id}
                                                value={String(player.id)}
                                            >
                                                {player.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid gap-3 lg:grid-cols-2 2xl:grid-cols-3">
                            {filteredVods.map((vod) => (
                                <Link
                                    key={vod.id}
                                    href={`/vods/${vod.id}`}
                                    className="group rounded-lg border bg-card p-3 transition hover:border-primary/50"
                                >
                                    <div className="flex gap-3">
                                        <div className="flex aspect-video w-40 shrink-0 items-center justify-center overflow-hidden rounded-md bg-muted">
                                            {vod.thumbnail_url ? (
                                                <img
                                                    src={vod.thumbnail_url}
                                                    alt=""
                                                    className="size-full object-cover"
                                                />
                                            ) : vod.source_type === 'local' ? (
                                                <FileVideo className="size-8 text-muted-foreground" />
                                            ) : (
                                                <Youtube className="size-8 text-muted-foreground" />
                                            )}
                                        </div>
                                        <div className="min-w-0 flex-1">
                                            <div className="flex items-start justify-between gap-2">
                                                <h2 className="truncate font-medium group-hover:text-primary">
                                                    {vod.title}
                                                </h2>
                                                <Badge
                                                    variant={
                                                        vod.status === 'ready'
                                                            ? 'secondary'
                                                            : 'outline'
                                                    }
                                                >
                                                    {vod.status}
                                                </Badge>
                                            </div>
                                            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                                                <UserRound className="size-3.5" />
                                                {vod.player?.name ??
                                                    'Unassigned'}
                                            </p>
                                            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                                                {vod.source_type ===
                                                'youtube_download' ? (
                                                    <Download className="size-3.5" />
                                                ) : (
                                                    <Play className="size-3.5" />
                                                )}
                                                {sourceLabels[vod.source_type]}
                                            </p>
                                            <p className="mt-1 flex items-center gap-1 text-sm text-muted-foreground">
                                                <CalendarClock className="size-3.5" />
                                                {vod.timestamps_count}{' '}
                                                timestamps
                                            </p>
                                        </div>
                                    </div>
                                </Link>
                            ))}
                        </div>
                    </section>
                </section>
            </main>
        </>
    );
}
