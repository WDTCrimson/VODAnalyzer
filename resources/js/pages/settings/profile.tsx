import { Form, Head, Link, usePage } from '@inertiajs/react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { send } from '@/routes/verification';
import type { Auth } from '@/types';

type PageProps = {
    auth: Auth;
};

const inputClass =
    'h-9 w-full rounded-xl border border-white/[0.08] bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] placeholder:text-[#6f6a80] outline-none focus:border-[rgba(251,44,77,0.32)]';

export default function Profile({
    mustVerifyEmail,
    status,
}: {
    mustVerifyEmail: boolean;
    status?: string;
}) {
    const { auth } = usePage<PageProps>().props;

    return (
        <>
            <Head title="Profile settings" />

            <div className="space-y-8">
                {/* Profile section */}
                <div className="rounded-[18px] border border-white/[0.08] bg-[#15131b] p-6">
                    <div className="mb-6">
                        <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                            Profile
                        </span>
                        <h2 className="mt-1.5 text-[16px] font-semibold text-[#f4f1f7]">
                            Personal information
                        </h2>
                        <p className="mt-1 text-[13px] text-[#a8a2b6]">
                            Update your display name and email address
                        </p>
                    </div>

                    <Form
                        {...ProfileController.update.form()}
                        options={{ preserveScroll: true }}
                        className="space-y-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <label className="text-[12px] font-medium text-[#a8a2b6]">
                                        Name
                                    </label>
                                    <input
                                        id="name"
                                        name="name"
                                        className={inputClass}
                                        defaultValue={auth.user.name}
                                        required
                                        autoComplete="name"
                                        placeholder="Full name"
                                    />
                                    <InputError message={errors.name} />
                                </div>

                                <div className="grid gap-1.5">
                                    <label className="text-[12px] font-medium text-[#a8a2b6]">
                                        Email address
                                    </label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        className={inputClass}
                                        defaultValue={auth.user.email}
                                        required
                                        autoComplete="username"
                                        placeholder="Email address"
                                    />
                                    <InputError message={errors.email} />
                                </div>

                                {mustVerifyEmail &&
                                    auth.user.email_verified_at === null && (
                                        <div className="rounded-xl border border-[rgba(255,177,61,0.25)] bg-[rgba(255,177,61,0.08)] px-4 py-3">
                                            <p className="text-[12.5px] text-[#ffb13d]">
                                                Your email address is
                                                unverified.{' '}
                                                <Link
                                                    href={send()}
                                                    as="button"
                                                    className="underline underline-offset-2 hover:text-[#f4f1f7]"
                                                >
                                                    Resend verification email
                                                </Link>
                                            </p>
                                            {status ===
                                                'verification-link-sent' && (
                                                <p className="mt-1 text-[12px] text-[#2fd6a6]">
                                                    Verification link sent.
                                                </p>
                                            )}
                                        </div>
                                    )}

                                <div className="pt-2">
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="inline-flex items-center gap-2 rounded-full bg-gradient-to-br from-[#ff4d68] to-[#e11d48] px-5 py-2 text-[13px] font-semibold text-white shadow-lg shadow-[#fb2c4d]/40 hover:from-[#ff5d75] hover:to-[#fb2c4d] disabled:opacity-50"
                                    >
                                        {processing
                                            ? 'Saving…'
                                            : 'Save changes'}
                                    </button>
                                </div>
                            </>
                        )}
                    </Form>
                </div>

                {/* Delete account */}
                <DeleteUser />
            </div>
        </>
    );
}
