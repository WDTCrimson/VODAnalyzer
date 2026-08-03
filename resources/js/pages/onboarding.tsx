import { Head, useForm } from '@inertiajs/react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { useState } from 'react';

export default function Onboarding() {
    const form = useForm({
        password: '',
        password_confirmation: '',
    });
    const [showPassword, setShowPassword] = useState(false);
    const [showConfirm, setShowConfirm] = useState(false);

    function submit(e: React.FormEvent) {
        e.preventDefault();
        form.post('/onboarding');
    }

    return (
        <>
            <Head title="Welcome — Set your password" />
            <div className="relative flex min-h-screen items-center justify-center bg-[#0c0b0f] px-4">
                <div
                    className="absolute inset-0 opacity-30"
                    style={{
                        background:
                            'repeating-linear-gradient(60deg,rgba(251,44,77,.04) 0 1px,transparent 1px 40px),repeating-linear-gradient(-60deg,rgba(167,139,250,.03) 0 1px,transparent 1px 40px)',
                    }}
                />
                <div className="relative w-full max-w-[420px] rounded-[24px] border border-white/[0.08] bg-[#15131b] p-8 shadow-[0_24px_60px_-20px_rgba(0,0,0,.5)]">
                    <div className="mb-6">
                        <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                            Studio · Crimson
                        </span>
                        <h1 className="mt-3 font-display text-[26px] leading-tight font-bold text-[#f4f1f7]">
                            Welcome to your review hub
                        </h1>
                        <p className="mt-2 text-[13.5px] leading-relaxed text-[#a8a2b6]">
                            Your coach has set up your account. Choose a secure
                            password to get started.
                        </p>
                    </div>

                    <form onSubmit={submit} className="space-y-4">
                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#a8a2b6]">
                                New password
                            </label>
                            <div className="relative">
                                <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6f6a80]" />
                                <input
                                    type={showPassword ? 'text' : 'password'}
                                    value={form.data.password}
                                    onChange={(e) =>
                                        form.setData('password', e.target.value)
                                    }
                                    className="w-full rounded-xl border border-white/[0.08] bg-[#0c0b0f] py-2.5 pr-10 pl-10 text-[14px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.4)]"
                                    placeholder="Min. 8 characters"
                                    required
                                    minLength={8}
                                />
                                <button
                                    type="button"
                                    onClick={() =>
                                        setShowPassword(!showPassword)
                                    }
                                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[#6f6a80] hover:text-[#a8a2b6]"
                                >
                                    {showPassword ? (
                                        <EyeOff className="size-4" />
                                    ) : (
                                        <Eye className="size-4" />
                                    )}
                                </button>
                            </div>
                            {form.errors.password && (
                                <p className="mt-1.5 text-[12px] text-[#fb2c4d]">
                                    {form.errors.password}
                                </p>
                            )}
                        </div>

                        <div>
                            <label className="mb-1.5 block text-[12px] font-medium text-[#a8a2b6]">
                                Confirm password
                            </label>
                            <div className="relative">
                                <Lock className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#6f6a80]" />
                                <input
                                    type={showConfirm ? 'text' : 'password'}
                                    value={form.data.password_confirmation}
                                    onChange={(e) =>
                                        form.setData(
                                            'password_confirmation',
                                            e.target.value,
                                        )
                                    }
                                    className="w-full rounded-xl border border-white/[0.08] bg-[#0c0b0f] py-2.5 pr-10 pl-10 text-[14px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.4)]"
                                    placeholder="Repeat your password"
                                    required
                                    minLength={8}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowConfirm(!showConfirm)}
                                    className="absolute top-1/2 right-3 -translate-y-1/2 text-[#6f6a80] hover:text-[#a8a2b6]"
                                >
                                    {showConfirm ? (
                                        <EyeOff className="size-4" />
                                    ) : (
                                        <Eye className="size-4" />
                                    )}
                                </button>
                            </div>
                        </div>

                        <button
                            type="submit"
                            disabled={form.processing}
                            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-4 py-2.5 text-[14px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                        >
                            {form.processing
                                ? 'Setting password...'
                                : 'Get started'}
                        </button>
                    </form>
                </div>
            </div>
        </>
    );
}
