import type { ReactNode } from 'react';
import { StudioNav } from '@/components/studio-nav';

export default function StudioLayout({ children }: { children: ReactNode }) {
    return (
        <div className="relative flex h-screen flex-col overflow-hidden bg-[#0c0b0f]">
            <StudioNav />
            {children}
        </div>
    );
}
