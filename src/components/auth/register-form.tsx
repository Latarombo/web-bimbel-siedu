'use client';
import { useTranslations } from 'next-intl';

import { useActionState, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { registerParent, type RegisterState } from '@/app/actions/register';
import GoogleButton from '@/components/auth/google-button';
import { useFormDraft } from '@/hooks/use-form-draft';

const initial: RegisterState = {};

// Checklist syarat password — cerminan registerSchema di actions/register.ts;
// kalau keduanya tidak sama, user lolos UI lalu ditolak server.

export default function RegisterForm({
    googleEnabled = false,
}: {
    googleEnabled?: boolean;
}) {
    const t = useTranslations('auth');
    const passwordRules = [
        {
            key: 'length',
            label: t('minimumEight'),
            test: (pw: string) => pw.length >= 8,
        },
    ] as const;
    const [state, formAction, pending] = useActionState(
        registerParent,
        initial,
    );
    const [showPassword, setShowPassword] = useState(false);
    const [password, setPassword] = useState('');
    const errors = state.fieldErrors ?? {};

    const [draft, setDraftField] = useFormDraft('siedu_draft_register', {
        email: state.email ?? '',
    });

    return (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-8 sm:p-10 w-full max-w-md">
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-6 sm:mb-8">
                {t('registerTitle')}
            </h2>

            {/* Error dari server — banner rose dengan ikon lingkaran seru sesuai referensi */}
            {state.error ? (
                <div
                    className="flex items-start gap-3 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300 mb-5"
                    role="alert"
                >
                    <svg
                        className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                        aria-hidden="true"
                    >
                        <circle
                            cx="12"
                            cy="12"
                            r="9"
                            stroke="currentColor"
                            strokeWidth={1.75}
                        />
                        <path
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            strokeWidth={1.75}
                            d="M12 8v4m0 4h.01"
                        />
                    </svg>
                    <div className="flex-1 leading-relaxed">{state.error}</div>
                </div>
            ) : null}

            <form action={formAction} className="space-y-5">
                {/* Email */}
                <div>
                    <label
                        htmlFor="email"
                        className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                        {t('email')}{' '}
                        <span className="text-danger" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <input
                        id="email"
                        name="email"
                        type="email"
                        required
                        maxLength={255}
                        autoComplete="email"
                        inputMode="email"
                        autoCorrect="off"
                        autoCapitalize="none"
                        spellCheck={false}
                        placeholder={t('emailPlaceholder')}
                        value={draft.email}
                        onChange={(e) => setDraftField('email', e.target.value)}
                        aria-invalid={errors.email ? true : undefined}
                        aria-describedby={
                            errors.email ? 'email-error' : undefined
                        }
                        className={`w-full h-11 px-3.5 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
                            errors.email
                                ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                : 'border-slate-200 dark:border-slate-800'
                        }`}
                    />
                    {errors.email ? (
                        <p
                            id="email-error"
                            className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                        >
                            {errors.email}
                        </p>
                    ) : null}
                </div>

                {/* Kata Sandi */}
                <div>
                    <label
                        htmlFor="password"
                        className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                        {t('password')}{' '}
                        <span className="text-danger" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <input
                            id="password"
                            name="password"
                            type={showPassword ? 'text' : 'password'}
                            required
                            minLength={8}
                            maxLength={72}
                            autoComplete="new-password"
                            autoCorrect="off"
                            autoCapitalize="none"
                            spellCheck={false}
                            placeholder={t('createPassword')}
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            aria-invalid={errors.password ? true : undefined}
                            aria-describedby={
                                [
                                    errors.password ? 'password-error' : null,
                                    'password-rules',
                                ]
                                    .filter(Boolean)
                                    .join(' ') || undefined
                            }
                            className={`w-full h-11 px-3.5 pr-12 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
                                errors.password
                                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-200 dark:border-slate-800'
                            }`}
                        />
                        <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-8 w-8 items-center justify-center rounded-full text-slate-500 dark:text-slate-400 hover:text-slate-700 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/60 focus:outline-none cursor-pointer transition-colors"
                            aria-label={
                                showPassword
                                    ? t('hidePassword')
                                    : t('showPassword')
                            }
                        >
                            {showPassword ? (
                                <svg
                                    className="w-5 h-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    xmlns="http://www.w3.org/2000/svg"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l3.59 3.59m0 0A9.953 9.953 0 0112 5c4.478 0 8.268 2.943 9.543 7a10.025 10.025 0 01-4.132 5.411m0 0L21 21"
                                    />
                                </svg>
                            ) : (
                                <svg
                                    className="w-5 h-5"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                    xmlns="http://www.w3.org/2000/svg"
                                    aria-hidden="true"
                                >
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                                    />
                                    <path
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        strokeWidth={2}
                                        d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                                    />
                                </svg>
                            )}
                        </button>
                    </div>
                    {/* Checklist real-time menggantikan hint statis */}
                    <ul id="password-rules" className="mt-2 space-y-1">
                        {passwordRules.map((rule) => {
                            const ok = rule.test(password);
                            return (
                                <li
                                    key={rule.key}
                                    className={`flex items-center gap-1.5 text-xs ${
                                        ok
                                            ? 'text-emerald-600 dark:text-emerald-400'
                                            : 'text-slate-600 dark:text-slate-400'
                                    }`}
                                >
                                    {ok ? (
                                        <svg
                                            className="w-3.5 h-3.5 shrink-0"
                                            fill="none"
                                            stroke="currentColor"
                                            viewBox="0 0 24 24"
                                            xmlns="http://www.w3.org/2000/svg"
                                            aria-hidden="true"
                                        >
                                            <path
                                                strokeLinecap="round"
                                                strokeLinejoin="round"
                                                strokeWidth={2.5}
                                                d="M5 13l4 4L19 7"
                                            />
                                        </svg>
                                    ) : (
                                        <span
                                            className="w-3.5 h-3.5 shrink-0 rounded-full border border-slate-300 dark:border-slate-700"
                                            aria-hidden="true"
                                        />
                                    )}
                                    {rule.label}
                                </li>
                            );
                        })}
                    </ul>
                    {errors.password ? (
                        <p
                            id="password-error"
                            className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                        >
                            {errors.password}
                        </p>
                    ) : null}
                </div>

                {/* Submit */}
                <button
                    type="submit"
                    disabled={pending}
                    className="w-full bg-brand hover:bg-brand-strong disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 rounded-lg transition-colors duration-200 flex items-center justify-center cursor-pointer shadow-xs"
                >
                    <span>{pending ? t('processing') : t('register')}</span>
                </button>
            </form>

            {/* Divider — pola identik LoginForm */}
            <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                    <div className="w-full border-t border-slate-200 dark:border-slate-800"></div>
                </div>
                <div className="relative flex justify-center">
                    <span className="bg-white dark:bg-slate-900 px-4 text-xs font-medium text-slate-600 dark:text-slate-400 tracking-wider">
                        {t('or')}
                    </span>
                </div>
            </div>

            {/* Daftar via Google — user baru otomatis loncat ke step 2, consent
                ditagih di sana; user lama (email bentrok) diarahkan ke login */}
            <GoogleButton
                label={t('googleRegister')}
                enabled={googleEnabled}
                title={t('googleSoon')}
            />

            {/* Login Link */}
            <p className="text-center text-sm text-body mt-6">
                {t('hasAccount')}{' '}
                <Link
                    href="/login"
                    className="text-brand hover:text-brand-strong font-semibold"
                >
                    {t('login')}
                </Link>
            </p>
        </div>
    );
}
