'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import { AlertCircle, CheckCircle2, Eye, EyeOff } from 'lucide-react';
import { savePassword, type PasswordState } from '@/app/actions/profile';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/field';

const initial: PasswordState = {};

function PasswordField({
    label,
    name,
    autoComplete,
    placeholder,
    error,
    disabled,
    showLabel,
    hideLabel,
}: {
    label: string;
    name: string;
    autoComplete: string;
    placeholder: string;
    error?: string;
    disabled: boolean;
    showLabel: string;
    hideLabel: string;
}) {
    const [visible, setVisible] = useState(false);

    return (
        <Field label={label} required error={error}>
            <div className="relative">
                <Input
                    name={name}
                    type={visible ? 'text' : 'password'}
                    required
                    minLength={8}
                    maxLength={72}
                    autoComplete={autoComplete}
                    placeholder={placeholder}
                    disabled={disabled}
                    className="pr-11"
                    aria-invalid={error ? true : undefined}
                />
                <button
                    type="button"
                    onClick={() => setVisible((prev) => !prev)}
                    aria-label={visible ? hideLabel : showLabel}
                    className="absolute right-2 top-1/2 -translate-y-1/2 grid size-8 place-items-center rounded-md text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/30 cursor-pointer transition-colors"
                >
                    {visible ? (
                        <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                        <Eye className="size-4" aria-hidden="true" />
                    )}
                </button>
            </div>
        </Field>
    );
}

export default function ProfilePasswordForm({
    hasPassword,
}: {
    hasPassword: boolean;
}) {
    const t = useTranslations('auth');
    const [state, formAction, pending] = useActionState(savePassword, initial);
    const formRef = useRef<HTMLFormElement>(null);
    const errors = state.fieldErrors ?? {};
    const effectiveHasPassword =
        hasPassword || Boolean(state.ok && state.mode === 'created');

    useEffect(() => {
        if (state.ok) {
            formRef.current?.reset();
        }
    }, [state.ok]);

    return (
        <div className="space-y-5">
            <div>
                <h2 className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {effectiveHasPassword
                        ? t('passwordSecurity.changeTitle')
                        : t('passwordSecurity.createTitle')}
                </h2>
                <p className="mt-1 text-sm text-muted leading-relaxed">
                    {effectiveHasPassword
                        ? t('passwordSecurity.changeDesc')
                        : t('passwordSecurity.createDesc')}
                </p>
            </div>

            <form ref={formRef} action={formAction} className="space-y-5">
                {state.ok && state.mode === 'created' ? (
                    <div
                        role="status"
                        className="flex items-start gap-3 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
                    >
                        <CheckCircle2
                            className="size-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5"
                            aria-hidden="true"
                        />
                        <div className="flex-1 leading-relaxed font-medium">
                            {t('passwordSecurity.createdSuccess')}
                        </div>
                    </div>
                ) : null}

                {state.error ? (
                    <div
                        role="alert"
                        className="flex items-start gap-3 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
                    >
                        <AlertCircle
                            className="size-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5"
                            aria-hidden="true"
                        />
                        <div className="flex-1 leading-relaxed">{state.error}</div>
                    </div>
                ) : null}

                {effectiveHasPassword ? (
                    <PasswordField
                        label={t('passwordSecurity.currentPassword')}
                        name="current_password"
                        autoComplete="current-password"
                        placeholder={t('passwordSecurity.currentPasswordPlaceholder')}
                        error={errors.current_password}
                        disabled={pending}
                        showLabel={t('showPassword')}
                        hideLabel={t('hidePassword')}
                    />
                ) : null}

                <PasswordField
                    label={t('passwordSecurity.newPassword')}
                    name="new_password"
                    autoComplete="new-password"
                    placeholder={t('passwordSecurity.newPasswordPlaceholder')}
                    error={errors.new_password}
                    disabled={pending}
                    showLabel={t('showPassword')}
                    hideLabel={t('hidePassword')}
                />

                <PasswordField
                    label={t('passwordSecurity.confirmPassword')}
                    name="confirm_password"
                    autoComplete="new-password"
                    placeholder={t('passwordSecurity.confirmPasswordPlaceholder')}
                    error={errors.confirm_password}
                    disabled={pending}
                    showLabel={t('showPassword')}
                    hideLabel={t('hidePassword')}
                />

                <div className="flex justify-end pt-2">
                    <Button
                        type="submit"
                        disabled={pending}
                        className="min-h-11 w-full sm:w-auto"
                    >
                        {pending
                            ? t('saving')
                            : effectiveHasPassword
                              ? t('passwordSecurity.changeSubmit')
                              : t('passwordSecurity.createSubmit')}
                    </Button>
                </div>
            </form>
        </div>
    );
}
