export type SupportedGame = 'league_of_legends' | 'valorant';

export type Player = {
    id: number;
    name: string;
    handle?: string | null;
    primary_game?: SupportedGame;
    notes?: string | null;
    strengths?: string | null;
    weaknesses?: string | null;
    improvement_items?: ImprovementItem[] | null;
    champion_pool?: PoolItem[] | null;
    map_pool?: PoolItem[] | null;
    coach_notes?: Array<{
        body: string;
        note_date?: string | null;
        created_at: string;
    }> | null;
    vods_count?: number;
    review_sessions_count?: number;
};

export type ImprovementItem = {
    title: string;
    progress: number;
    status: 'todo' | 'in_progress' | 'done';
};

export type PoolItem = {
    name: string;
    proficiency: number;
    notes?: string | null;
};

export type ReviewSession = {
    id: number;
    title: string;
    game: SupportedGame;
    share_token?: string;
    is_live?: boolean;
    player?: Player | null;
    vods_count?: number;
    last_reviewed_at?: string | null;
    members?: Array<{
        id: number;
        name: string;
    }>;
};

export type Student = {
    id: number;
    name: string;
    email: string;
};

export type VodSummary = {
    id: number;
    title: string;
    game: SupportedGame;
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

export type GameAssets = {
    characters: GameAsset[];
    maps: GameAsset[];
    auxiliary: GameAsset[];
};
