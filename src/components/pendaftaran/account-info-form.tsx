'use client';
import { useTranslations } from 'next-intl';

import { useActionState, useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';
import {
    saveAccountInfo,
    validateStep1,
    type AccountInfoState,
} from '@/app/actions/account-info';
import { CardSelect } from '@/components/ui/card-select';
import { useFormDraft } from '@/hooks/use-form-draft';
import {
    PHONE_INPUT_MAX_LENGTH,
    PHONE_PLACEHOLDER,
    normalizePhoneForInput,
    sanitizePhoneInput,
} from '@/lib/format/phone';

const initial: AccountInfoState = {};

export const WILAYAH_OPTIONS = [
    { value: 'Kecamatan Klojen, Kota Malang', labelKey: 'wilayahKlojen' },
    { value: 'Kecamatan Lowokwaru, Kota Malang', labelKey: 'wilayahLowokwaru' },
    { value: 'Kecamatan Blimbing, Kota Malang', labelKey: 'wilayahBlimbing' },
    { value: 'Kecamatan Sukun, Kota Malang', labelKey: 'wilayahSukun' },
    { value: 'Kecamatan Kedungkandang, Kota Malang', labelKey: 'wilayahKedungkandang' },
    { value: 'Kabupaten Malang', labelKey: 'wilayahKabupatenMalang' },
    { value: 'Luar Kota / Lainnya', labelKey: 'wilayahLuarKota' },
] as const;

export default function AccountInfoForm({
    needsConsent = false,
    isGoogle = false,
    currentName = '',
    telepon = '',
    dikembalikan = false,
}: {
    needsConsent?: boolean;
    isGoogle?: boolean;
    currentName?: string;
    telepon?: string;
    /** User mencoba membuka dashboard sebelum menuntaskan step ini. */
    dikembalikan?: boolean;
}) {
    const t = useTranslations('auth');
    const tp = useTranslations('public');
    const [state, formAction, pending] = useActionState(
        saveAccountInfo,
        initial,
    );
    const errors = state.fieldErrors ?? {};
    const teleponAwal = normalizePhoneForInput(telepon);

    const [step, setStep] = useState<1 | 2>(1);
    const [isValidatingStep1, setIsValidatingStep1] = useState(false);
    const [clientErrors, setClientErrors] = useState<{
        name?: string;
        nomor_telepon?: string;
    }>({});

    const { draft, setDraftField } = useFormDraft('siedu_draft_account_info', {
        name: currentName,
        nomor_telepon: teleponAwal,
        wilayah: '',
        detail_alamat: '',
    });

    useEffect(() => {
        if (currentName && !draft.name) {
            setDraftField('name', currentName);
        }
    }, [currentName, draft.name, setDraftField]);

    useEffect(() => {
        if (teleponAwal && !draft.nomor_telepon) {
            setDraftField('nomor_telepon', teleponAwal);
        }
    }, [teleponAwal, draft.nomor_telepon, setDraftField]);

    useEffect(() => {
        if (state.name && !draft.name) setDraftField('name', state.name);
        if (state.nomor_telepon && !draft.nomor_telepon)
            setDraftField('nomor_telepon', state.nomor_telepon);
        if (state.wilayah && !draft.wilayah)
            setDraftField('wilayah', state.wilayah);
        if (state.detail_alamat && !draft.detail_alamat)
            setDraftField('detail_alamat', state.detail_alamat);
    }, [
        state.name,
        state.nomor_telepon,
        state.wilayah,
        state.detail_alamat,
        draft,
        setDraftField,
    ]);

    // Jika server mengembalikan error pada field nama atau nomor HP, otomatis arahkan kembali ke Langkah 1
    const hasServerStep1Error = Boolean(errors.name || errors.nomor_telepon);
    const [prevHasServerStep1Error, setPrevHasServerStep1Error] =
        useState(hasServerStep1Error);
    if (hasServerStep1Error !== prevHasServerStep1Error) {
        setPrevHasServerStep1Error(hasServerStep1Error);
        if (hasServerStep1Error) {
            setStep(1);
        }
    }

    const handleNextStep = async () => {
        const errs: { name?: string; nomor_telepon?: string } = {};
        if (!draft.name.trim()) {
            errs.name = t('nameMin');
        }
        if (!draft.nomor_telepon.trim()) {
            errs.nomor_telepon = t('phoneMinDigits');
        }
        if (Object.keys(errs).length > 0) {
            setClientErrors(errs);
            return;
        }

        setIsValidatingStep1(true);
        setClientErrors({});

        try {
            const res = await validateStep1(draft.name, draft.nomor_telepon);
            if (!res.valid && res.fieldErrors) {
                setClientErrors(res.fieldErrors);
            } else {
                if (res.normalizedPhone) {
                    setDraftField('nomor_telepon', res.normalizedPhone);
                }
                setStep(2);
            }
        } catch {
            setClientErrors({
                nomor_telepon: tp('phoneVerifyFailed'),
            });
        } finally {
            setIsValidatingStep1(false);
        }
    };

    return (
        <div className="bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-8 sm:p-10 w-full max-w-md transition-all">
            <h2 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 mb-2 tracking-tight">
                {step === 1 ? tp('accountStep1Title') : t('residentialAddress')}
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                {step === 1
                    ? tp('accountStep1Desc')
                    : tp('accountStep2Desc')}
            </p>

            {/* Dikembalikan gerbang dashboard karena mencoba lanjut sebelum selesai (hanya di langkah 1) */}
            {dikembalikan && step === 1 ? (
                <div
                    className="mb-6 flex items-start gap-3 rounded-lg border border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-900 dark:text-amber-300"
                    role="alert"
                >
                    <svg
                        className="h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400 mt-0.5"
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
                    <div className="flex-1 leading-relaxed">
                        {t('accountIncomplete')}
                    </div>
                </div>
            ) : null}

            {/* Akun via Google: pengingat consent */}
            {needsConsent && isGoogle && step === 1 ? (
                <div
                    className="mb-6 flex items-start gap-3 rounded-lg border border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 px-4 py-3 text-sm text-blue-900 dark:text-blue-300"
                    role="alert"
                >
                    <svg
                        className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400 mt-0.5"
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
                            d="M12 16v-4m0-4h.01"
                        />
                    </svg>
                    <div className="flex-1 leading-relaxed">
                        {t('googleConsent')}
                    </div>
                </div>
            ) : null}

            {/* Error server jika ada */}
            {state.error ? (
                <div
                    className="mb-6 flex items-start gap-3 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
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
                {/* ================= LANGKAH 1: KONTAK & IDENTITAS ================= */}
                {step === 1 && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                        {/* Nama Lengkap */}
                        <div>
                            <label
                                htmlFor="name"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('fullName')}{' '}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <input
                                id="name"
                                name="name"
                                type="text"
                                required
                                maxLength={100}
                                autoComplete="name"
                                autoCapitalize="words"
                                placeholder={t('identityName')}
                                value={draft.name}
                                onChange={(e) => {
                                    setDraftField('name', e.target.value);
                                    setClientErrors((prev) => ({
                                        ...prev,
                                        name: undefined,
                                    }));
                                }}
                                aria-invalid={
                                    errors.name || clientErrors.name
                                        ? true
                                        : undefined
                                }
                                aria-describedby={
                                    errors.name || clientErrors.name
                                        ? 'name-error'
                                        : undefined
                                }
                                className={`w-full h-11 px-3.5 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
                                    errors.name || clientErrors.name
                                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-200 dark:border-slate-800'
                                }`}
                            />
                            {errors.name || clientErrors.name ? (
                                <p
                                    id="name-error"
                                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                                >
                                    {errors.name ?? clientErrors.name}
                                </p>
                            ) : null}
                        </div>

                        {/* Nomor HP WhatsApp */}
                        <div>
                            <label
                                htmlFor="nomor_telepon"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('phone')}{' '}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <input
                                id="nomor_telepon"
                                name="nomor_telepon"
                                type="tel"
                                required
                                maxLength={PHONE_INPUT_MAX_LENGTH}
                                inputMode="tel"
                                autoComplete="tel"
                                placeholder={PHONE_PLACEHOLDER}
                                value={draft.nomor_telepon}
                                onChange={(e) => {
                                    setDraftField(
                                        'nomor_telepon',
                                        sanitizePhoneInput(e.target.value),
                                    );
                                    setClientErrors((prev) => ({
                                        ...prev,
                                        nomor_telepon: undefined,
                                    }));
                                }}
                                aria-invalid={
                                    errors.nomor_telepon ||
                                    clientErrors.nomor_telepon
                                        ? true
                                        : undefined
                                }
                                aria-describedby={
                                    errors.nomor_telepon ||
                                    clientErrors.nomor_telepon
                                        ? 'phone-error'
                                        : 'phone-hint'
                                }
                                className={`w-full h-11 px-3.5 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
                                    errors.nomor_telepon ||
                                    clientErrors.nomor_telepon
                                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-200 dark:border-slate-800'
                                }`}
                            />
                            {errors.nomor_telepon ||
                            clientErrors.nomor_telepon ? (
                                <p
                                    id="phone-error"
                                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                                >
                                    {errors.nomor_telepon ??
                                        clientErrors.nomor_telepon}
                                </p>
                            ) : (
                                <p
                                    id="phone-hint"
                                    className="mt-1.5 text-xs text-slate-500 dark:text-slate-400"
                                >
                                    {t('phoneHint')}
                                </p>
                            )}
                        </div>

                        {/* Tombol Lanjut ke Langkah 2 */}
                        <div className="pt-2">
                            <button
                                type="button"
                                onClick={handleNextStep}
                                disabled={isValidatingStep1}
                                className="w-full bg-brand hover:bg-brand-strong disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 rounded-lg transition-colors duration-200 flex items-center justify-center cursor-pointer shadow-xs mt-2"
                            >
                                <span>
                                    {isValidatingStep1
                                        ? t('processing')
                                        : t('continue')}
                                </span>
                            </button>
                        </div>
                    </div>
                )}

                {/* ================= LANGKAH 2: ALAMAT DOMISILI & PERSETUJUAN ================= */}
                {step === 2 && (
                    <div className="space-y-5 animate-in fade-in duration-200">
                        {/* Hidden inputs untuk nilai Langkah 1 agar terkirim ke Server Action */}
                        <input type="hidden" name="name" value={draft.name} />
                        <input
                            type="hidden"
                            name="nomor_telepon"
                            value={draft.nomor_telepon}
                        />

                        {/* Kecamatan / Wilayah */}
                        <div>
                            <label
                                htmlFor="wilayah"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('districtRegion')}{' '}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <CardSelect
                                id="wilayah"
                                name="wilayah"
                                required
                                size="md"
                                value={draft.wilayah}
                                onChange={(val) =>
                                    setDraftField('wilayah', val)
                                }
                                options={WILAYAH_OPTIONS.map((opt) => ({
                                    value: opt.value,
                                    label: tp(opt.labelKey),
                                }))}
                                placeholder={t('selectDistrict')}
                                modalTitle={t('districtRegion')}
                                ariaInvalid={Boolean(errors.wilayah)}
                                ariaDescribedby={
                                    errors.wilayah ? 'wilayah-error' : undefined
                                }
                            />
                            {errors.wilayah ? (
                                <p
                                    id="wilayah-error"
                                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                                >
                                    {errors.wilayah}
                                </p>
                            ) : null}
                        </div>

                        {/* Detail Alamat Rumah */}
                        <div>
                            <label
                                htmlFor="detail_alamat"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('streetAddress')}{' '}
                                <span
                                    className="text-danger"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <textarea
                                id="detail_alamat"
                                name="detail_alamat"
                                rows={2}
                                required
                                maxLength={500}
                                placeholder={t('streetAddressPlaceholder')}
                                value={draft.detail_alamat}
                                onChange={(e) =>
                                    setDraftField(
                                        'detail_alamat',
                                        e.target.value,
                                    )
                                }
                                aria-invalid={
                                    errors.detail_alamat ? true : undefined
                                }
                                className={`w-full px-3.5 py-2.5 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 resize-none ${
                                    errors.detail_alamat
                                        ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                        : 'border-slate-200 dark:border-slate-800'
                                }`}
                            />
                            {errors.detail_alamat ? (
                                <p
                                    id="detail-alamat-error"
                                    className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                                >
                                    {errors.detail_alamat}
                                </p>
                            ) : null}
                        </div>

                        {/* Consent (PRD F1) bila belum pernah disetujui */}
                        {needsConsent ? (
                            <fieldset className="space-y-2.5 pt-1">
                                <legend className="sr-only">
                                    {t('consent')}
                                </legend>
                                <div className="flex items-start gap-2.5">
                                    <input
                                        id="consent_privasi"
                                        name="consent_privasi"
                                        type="checkbox"
                                        required
                                        aria-invalid={
                                            errors.consent_privasi
                                                ? true
                                                : undefined
                                        }
                                        className="mt-0.5 h-4 w-4 shrink-0 accent-brand cursor-pointer"
                                    />
                                    <label
                                        htmlFor="consent_privasi"
                                        className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 leading-snug cursor-pointer"
                                    >
                                        {t('consentRead')}{' '}
                                        <Link
                                            href="/privacy-policy"
                                            target="_blank"
                                            className="text-brand hover:underline font-medium"
                                        >
                                            {t('privacy')}
                                        </Link>{' '}
                                        {t('and')}{' '}
                                        <Link
                                            href="/terms"
                                            target="_blank"
                                            className="text-brand hover:underline font-medium"
                                        >
                                            {t('terms')}
                                        </Link>
                                        {t('consentSuffix')}
                                    </label>
                                </div>
                                {errors.consent_privasi ? (
                                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400 font-medium">
                                        {errors.consent_privasi}
                                    </p>
                                ) : null}
                            </fieldset>
                        ) : null}

                        {/* Tombol Aksi: Lanjutkan (Primary w-full) & Kembali (Link Teks Bersih — Opsi A) */}
                        <div className="pt-2">
                            <button
                                type="submit"
                                disabled={pending}
                                className="w-full bg-brand hover:bg-brand-strong disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 rounded-lg transition-colors duration-200 flex items-center justify-center cursor-pointer shadow-xs"
                            >
                                <span>
                                    {pending ? t('processing') : t('continue')}
                                </span>
                            </button>
                        </div>

                        <div className="mt-6 text-center">
                            <button
                                type="button"
                                onClick={() => setStep(1)}
                                disabled={pending}
                                className="inline-block text-sm font-semibold text-brand hover:text-brand-strong transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                                {t('backStep')}
                            </button>
                        </div>
                    </div>
                )}
            </form>
        </div>
    );
}
