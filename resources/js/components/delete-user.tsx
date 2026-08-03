import { Form } from '@inertiajs/react';
import { useRef } from 'react';
import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';

export default function DeleteUser() {
    const passwordInput = useRef<HTMLInputElement>(null);

    return (
        <div className="rounded-[18px] border border-[rgba(251,44,77,0.2)] bg-[rgba(251,44,77,0.05)] p-6">
            <div className="mb-4">
                <span className="font-mono text-[10.5px] font-medium tracking-[0.26em] text-[#fb2c4d] uppercase">
                    Danger zone
                </span>
                <h2 className="mt-1.5 text-[16px] font-semibold text-[#f4f1f7]">
                    Delete account
                </h2>
                <p className="mt-1 text-[13px] text-[#a8a2b6]">
                    Permanently delete your account and all associated data.
                    This cannot be undone.
                </p>
            </div>

            <Dialog>
                <DialogTrigger asChild>
                    <button
                        data-test="delete-user-button"
                        className="inline-flex items-center gap-2 rounded-full border border-[rgba(251,44,77,0.35)] bg-[rgba(251,44,77,0.12)] px-4 py-2 text-[13px] font-semibold text-[#fb2c4d] transition-colors hover:bg-[rgba(251,44,77,0.22)]"
                    >
                        Delete account
                    </button>
                </DialogTrigger>
                <DialogContent className="border-white/8 bg-surface text-[#f4f1f7] sm:max-w-sm">
                    <DialogTitle className="text-[15px] font-semibold text-[#f4f1f7]">
                        Delete your account?
                    </DialogTitle>
                    <DialogDescription className="text-[12.5px] text-[#a8a2b6]">
                        All your data will be permanently removed. Enter your
                        password to confirm.
                    </DialogDescription>

                    <Form
                        {...ProfileController.destroy.form()}
                        options={{ preserveScroll: true }}
                        onError={() => passwordInput.current?.focus()}
                        resetOnSuccess
                        className="space-y-4"
                    >
                        {({ resetAndClearErrors, processing, errors }) => (
                            <>
                                <div className="grid gap-1.5">
                                    <label className="sr-only">Password</label>
                                    <PasswordInput
                                        id="password"
                                        name="password"
                                        ref={passwordInput}
                                        className="h-9 w-full rounded-xl border border-white/8 bg-[#0c0b0f] px-3 text-[13px] text-[#f4f1f7] outline-none placeholder:text-[#6f6a80] focus:border-[rgba(251,44,77,0.32)]"
                                        placeholder="Your password"
                                        autoComplete="current-password"
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <DialogFooter className="gap-2">
                                    <DialogClose asChild>
                                        <button
                                            type="button"
                                            onClick={() =>
                                                resetAndClearErrors()
                                            }
                                            className="rounded-full border border-white/8 px-4 py-2 text-[13px] font-medium text-[#a8a2b6] hover:bg-white/4 hover:text-[#f4f1f7]"
                                        >
                                            Cancel
                                        </button>
                                    </DialogClose>
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        data-test="confirm-delete-user-button"
                                        className="inline-flex items-center rounded-full border border-[rgba(251,44,77,0.35)] bg-[rgba(251,44,77,0.12)] px-4 py-2 text-[13px] font-semibold text-[#fb2c4d] hover:bg-[rgba(251,44,77,0.22)] disabled:opacity-50"
                                    >
                                        {processing
                                            ? 'Deleting…'
                                            : 'Delete account'}
                                    </button>
                                </DialogFooter>
                            </>
                        )}
                    </Form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
