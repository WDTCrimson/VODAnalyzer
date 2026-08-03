import { Head } from '@inertiajs/react';
import { Monitor, Moon, Sun } from 'lucide-react';
import type { Appearance } from '@/hooks/use-appearance';
import { useAppearance } from '@/hooks/use-appearance';

const tabs: { value: Appearance; icon: typeof Sun; label: string }[] = [
    { value: 'light', icon: Sun, label: 'Light' },
    { value: 'dark', icon: Moon, label: 'Dark' },
    { value: 'system', icon: Monitor, label: 'System' },
];

export default function AppearancePage() {
    const { appearance, updateAppearance } = useAppearance();

    return (
        <>
            <Head title="Appearance settings" />

            <div className="rounded-[18px] border border-white/[0.08] bg-[#15131b] p-6">
                <div className="mb-6">
                    <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                        Appearance
                    </span>
                    <h2 className="mt-1.5 text-[16px] font-semibold text-[#f4f1f7]">
                        Theme
                    </h2>
                    <p className="mt-1 text-[13px] text-[#a8a2b6]">
                        Choose how Crimson Forge looks for you
                    </p>
                </div>

                <div className="flex gap-3">
                    {tabs.map(({ value, icon: Icon, label }) => (
                        <button
                            key={value}
                            onClick={() => updateAppearance(value)}
                            className={`flex flex-1 flex-col items-center gap-3 rounded-xl border p-4 text-[13px] font-medium transition-colors ${
                                appearance === value
                                    ? 'border-[rgba(251,44,77,0.4)] bg-[rgba(251,44,77,0.10)] text-[#fb2c4d]'
                                    : 'border-white/[0.08] bg-[#0c0b0f] text-[#a8a2b6] hover:border-white/20 hover:text-[#f4f1f7]'
                            }`}
                        >
                            <Icon className="size-5" />
                            {label}
                        </button>
                    ))}
                </div>
            </div>
        </>
    );
}
