import { router } from '@inertiajs/react';
import { X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { GameAsset } from '@/types';
import StrategyCanvas from './strategy-canvas';
import type {StrategyElement} from './strategy-canvas';

type Props = {
    open: boolean;
    onClose: () => void;
    vodId: number;
    timestampId: number | null;
    currentTime?: number;
    existingAnnotationId?: number | null;
    mapImageUrl: string;
    championAssets: GameAsset[];
    initialElements?: StrategyElement[];
    readOnly?: boolean;
};

export default function StrategyModal({
    open,
    onClose,
    vodId,
    timestampId,
    currentTime,
    existingAnnotationId,
    mapImageUrl,
    championAssets,
    initialElements,
    readOnly,
}: Props) {
    const [elements, setElements] = useState<StrategyElement[]>(initialElements ?? []);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        setElements(initialElements ?? []);
    }, [initialElements]);

    if (!open) {
return null;
}

    function handleSave() {
        if (elements.length === 0) {
return;
}

        setSaving(true);

        if (existingAnnotationId) {
            // Update existing strategy annotation
            router.patch(
                `/vods/${vodId}/annotations/${existingAnnotationId}`,
                {
                    payload: { elements },
                    frame_time_seconds: null,
                },
                {
                    preserveScroll: true,
                    onFinish: () => {
                        setSaving(false);
                        onClose();
                    },
                },
            );

            return;
        }

        if (timestampId) {
            router.post(
                `/vods/${vodId}/annotations`,
                {
                    timestamp_id: timestampId,
                    type: 'strategy',
                    frame_time_seconds: null,
                    payload: { elements },
                },
                {
                    preserveScroll: true,
                    onFinish: () => {
                        setSaving(false);
                        onClose();
                    },
                },
            );

            return;
        }

        // Create a timestamp + strategy annotation in one go
        router.post(
            `/vods/${vodId}/strategy`,
            {
                time_seconds: currentTime ?? 0,
                payload: { elements },
            },
            {
                preserveScroll: true,
                onFinish: () => {
                    setSaving(false);
                    onClose();
                },
            },
        );
    }

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm">
            <div className="flex h-[96vh] w-[96vw] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0c0b0f] shadow-2xl">
                {/* Header */}
                <div className="flex items-center justify-between border-b border-white/[0.08] px-4 py-3">
                    <div>
                        <span className="font-mono text-[10.5px] font-medium uppercase tracking-[0.26em] text-[#fb2c4d]">
                            Strategy canvas
                        </span>
                        <h2 className="text-[15px] font-semibold text-[#f4f1f7]">
                            Summoner&apos;s Rift
                        </h2>
                    </div>
                    <div className="flex items-center gap-2">
                        {!readOnly && (
                            <button
                                type="button"
                                onClick={handleSave}
                                disabled={saving || elements.length === 0}
                                className="inline-flex items-center gap-1.5 rounded-lg bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-3 py-1.5 text-[13px] font-medium text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                            >
                                {saving
                                    ? 'Saving…'
                                    : existingAnnotationId
                                      ? 'Update strategy'
                                      : 'Save strategy'}
                            </button>
                        )}
                        <button
                            type="button"
                            onClick={onClose}
                            className="grid size-8 place-items-center rounded-full text-[#a8a2b6] hover:bg-white/[0.06] hover:text-[#f4f1f7]"
                        >
                            <X className="size-4" />
                        </button>
                    </div>
                </div>

                {/* Canvas */}
                <div className="flex-1 min-h-0">
                    <StrategyCanvas
                        mapImageUrl={mapImageUrl}
                        championAssets={championAssets}
                        initialElements={initialElements}
                        readOnly={readOnly}
                        onChange={setElements}
                    />
                </div>
            </div>
        </div>
    );
}
