export type Player = {
    id: number;
    name: string;
    handle?: string | null;
    primary_game?: string;
    vods_count?: number;
};

export type ReviewSession = {
    id: number;
    title: string;
    game: string;
    share_token?: string;
    player?: Player | null;
};

export type Student = {
    id: number;
    name: string;
    email: string;
};

export type VodSummary = {
    id: number;
    title: string;
    game: string;
    source_type: 'local' | 'youtube_embed' | 'youtube_download';
    status: 'pending' | 'processing' | 'ready' | 'failed';
    duration_seconds?: number | null;
    thumbnail_url?: string | null;
    external_url?: string | null;
    player?: Player | null;
    review_session?: ReviewSession | null;
    timestamps_count: number;
    created_at?: string;
    shared_with?: { id: number; name: string }[] | null;
    user?: { id: number; name: string } | null;
};

export type VodDetail = VodSummary & {
    media_url?: string | null;
    embed_url?: string | null;
    external_id?: string | null;
    metadata?: Record<string, unknown> | null;
    shared_with?: { id: number; name: string }[] | null;
};

export type AnnotationPayload = {
    color?: string;
    width?: number;
    strokes?: Array<Array<{ x: number; y: number }>>;
    arrowStrokes?: Array<Array<{ x: number; y: number }>>;
    arrows?: Array<{
        start: { x: number; y: number };
        end: { x: number; y: number };
    }>;
};

export type TimestampItem = {
    id: number;
    label: string;
    notes?: string | null;
    time_seconds: number;
    tags: string[];
    color: string;
    annotations: Array<{
        id: number;
        type: string;
        frame_time_seconds?: number | null;
        payload: AnnotationPayload;
    }>;
};

export type GameAsset = {
    id: number;
    name: string;
    slug: string;
    version: string;
    image_url?: string | null;
    data?: Record<string, unknown> | null;
};
