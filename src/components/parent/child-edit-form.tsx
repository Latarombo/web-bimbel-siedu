'use client';

import { useActionState, useEffect, useState } from 'react';
import { useTranslations, useLocale } from 'next-intl';
import { Link } from '@/i18n/navigation';
import { DatePicker } from '@/components/ui/date-picker';
import { CardSelect } from '@/components/ui/card-select';
import { updateChild } from '@/app/actions/child-info';
import {
    PHONE_INPUT_MAX_LENGTH,
    PHONE_PLACEHOLDER,
    formatPhoneDisplay,
    normalizePhoneForInput,
    sanitizePhoneInput,
} from '@/lib/format/phone';
import { JENJANG_STYLES } from '@/components/parent/children/types';
import {
    KELAS_OPTIONS,
    inferJenjangDanKelasFromBirthDate,
} from '@/components/pendaftaran/child-info-form';
import { BookOpen, Phone, Mail, Lock, User } from 'lucide-react';

export interface ChildEditData {
    id: number;
    nama: string;
    tanggalLahir: string;
    jenjangTerakhir: string;
    tingkat: string;
    emailNotifikasi: string;
    nomorTelepon: string;
}

interface ChildEditFormProps {
    anak: ChildEditData;
    parentPhone: string;
    isLocked: boolean;
    isModal?: boolean;
    onSuccess?: () => void;
    onCancel?: () => void;
}

const JENJANG_LIST = [
    { value: 'TK', label: 'TK' },
    { value: 'SD', label: 'SD' },
    { value: 'SMP', label: 'SMP' },
    { value: 'SMA', label: 'SMA' },
] as const;

function hitungUmur(
    tanggalLahir: string,
    tr: (key: string, values?: Record<string, string | number>) => string,
): string {
    try {
        const lahir = new Date(tanggalLahir);
        const now = new Date();
        let umur = now.getFullYear() - lahir.getFullYear();
        const m = now.getMonth() - lahir.getMonth();
        if (m < 0 || (m === 0 && now.getDate() < lahir.getDate())) {
            umur--;
        }
        if (umur <= 0) return tr('ageBaby');
        return tr('ageYears', { age: umur });
    } catch {
        return '';
    }
}

export function ChildEditForm({
    anak,
    parentPhone,
    isLocked,
    isModal = false,
    onSuccess,
    onCancel,
}: ChildEditFormProps) {
    const t = useTranslations('auth');
    const tr = useTranslations('parent');
    const locale = useLocale();

    const [state, formAction, pending] = useActionState(updateChild, {});

    useEffect(() => {
        if (state.ok && onSuccess) {
            onSuccess();
        }
    }, [state.ok, onSuccess]);

    const [nama, setNama] = useState(anak.nama);
    const [tanggalLahir, setTanggalLahir] = useState(anak.tanggalLahir);
    const [jenjang, setJenjang] = useState<'TK' | 'SD' | 'SMP' | 'SMA' | ''>(
        (anak.jenjangTerakhir as 'TK' | 'SD' | 'SMP' | 'SMA') || '',
    );
    const [tingkat, setTingkat] = useState(anak.tingkat);

    const normalizedParentPhone = normalizePhoneForInput(parentPhone);
    const normalizedChildPhone = normalizePhoneForInput(anak.nomorTelepon);
    const [hpValue, setHpValue] = useState(normalizedChildPhone);
    const [hpSama, setHpSama] = useState(
        Boolean(
            normalizedParentPhone &&
            normalizedChildPhone &&
            normalizedChildPhone === normalizedParentPhone,
        ),
    );
    const [emailValue, setEmailValue] = useState(anak.emailNotifikasi);

    const errors = state.fieldErrors || {};

    const jenjangKey =
        (anak.jenjangTerakhir?.toUpperCase() ?? 'DEFAULT') in JENJANG_STYLES
            ? (anak.jenjangTerakhir?.toUpperCase() as keyof typeof JENJANG_STYLES)
            : 'DEFAULT';
    const style = JENJANG_STYLES[jenjangKey] ?? JENJANG_STYLES.DEFAULT;
    const inisial = anak.nama.trim().slice(0, 2).toUpperCase();
    const umur = hitungUmur(anak.tanggalLahir, tr);

    const inputBase =
        'w-full h-11 pl-10 pr-4 text-base sm:text-sm text-slate-800 border border-slate-200 dark:border-slate-800 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/20 focus:border-brand transition-all placeholder:text-slate-500 dark:placeholder:text-slate-400 bg-white dark:bg-slate-900';

    const currentKelasOptions = jenjang ? KELAS_OPTIONS[jenjang] : [];

    return (
        <div
            className={
                isModal
                    ? 'w-full'
                    : 'w-full max-w-[460px] mx-auto bg-white dark:bg-slate-900 rounded-2xl sm:rounded-3xl shadow-xl border border-slate-100 dark:border-slate-800 p-6 sm:p-8'
            }
        >
            {/* Header Form — hanya saat standalone (di modal sudah ada header dialog) */}
            {!isModal && (
                <div className="mb-6">
                    <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-1.5 sm:mb-2">
                        {tr('editProfileTitle', { name: anak.nama })}
                    </h1>
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mb-6 leading-relaxed">
                        {isLocked ? tr('editDescLocked') : tr('editDesc')}
                    </p>
                </div>
            )}

            {isLocked ? (
                <div className="space-y-4">
                    {/* MODE TERKUNCI (Ada Kelas Aktif): TAMPILAN READ-ONLY LENGKAP */}
                    <div
                        className={`rounded-2xl border border-slate-200/90 dark:border-slate-700 ${style.bgGradient} p-4.5 space-y-3`}
                    >
                        <div className="flex items-center gap-3.5">
                            <div
                                className={`flex size-13 items-center justify-center rounded-2xl ${style.avatarBg} font-black text-lg shadow-2xs shrink-0`}
                            >
                                {inisial}
                            </div>
                            <div className="min-w-0 flex-1">
                                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-slate-100 tracking-tight truncate">
                                    {anak.nama}
                                </h3>
                                <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                                    <span
                                        className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md border ${style.badgeBg} ${style.badgeText} ${style.badgeBorder}`}
                                    >
                                        <BookOpen className="size-3" />
                                        {anak.jenjangTerakhir}
                                        {anak.tingkat
                                            ? ` • ${anak.tingkat}`
                                            : ''}
                                    </span>
                                    <span className="text-xs text-slate-500 dark:text-slate-400 font-medium">
                                        {umur}
                                    </span>
                                </div>
                            </div>
                        </div>

                        <div className="flex items-start gap-2.5 rounded-xl bg-amber-50/90 dark:bg-amber-500/10 border border-amber-200/90 dark:border-amber-500/30 p-3 text-xs text-amber-800 dark:text-amber-300">
                            <Lock className="size-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                            <p className="leading-relaxed">
                                {tr('editLockedNotice')}
                            </p>
                        </div>
                    </div>

                    {/* Rincian Kontak Statis */}
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/40 p-4 space-y-2.5 text-xs text-slate-700 dark:text-slate-300">
                        <div className="flex items-center justify-between">
                            <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                <Phone className="size-3.5 text-slate-400 dark:text-slate-500" />{' '}
                                {t('childPhone')}
                            </span>
                            <span className="font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                                {formatPhoneDisplay(anak.nomorTelepon)}
                            </span>
                        </div>
                        {anak.emailNotifikasi && (
                            <div className="flex items-center justify-between">
                                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                                    <Mail className="size-3.5 text-slate-400 dark:text-slate-500" />{' '}
                                    {t('childEmail')}
                                </span>
                                <span className="font-semibold text-slate-900 dark:text-slate-100">
                                    {anak.emailNotifikasi}
                                </span>
                            </div>
                        )}
                    </div>

                    <div className="pt-2">
                        {onCancel ? (
                            <button
                                type="button"
                                onClick={onCancel}
                                className="w-full flex items-center justify-center py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-slate-800 dark:hover:bg-slate-700 text-white text-sm font-semibold transition-all duration-150 active:scale-[0.99] cursor-pointer shadow-sm"
                            >
                                <span>{tr('cancelBackChildren')}</span>
                            </button>
                        ) : (
                            <Link
                                href="/children"
                                className="w-full flex items-center justify-center py-3 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-all duration-150 active:scale-[0.99] cursor-pointer shadow-sm"
                            >
                                <span>{tr('cancelBackChildren')}</span>
                            </Link>
                        )}
                    </div>
                </div>
            ) : (
                <form action={formAction} className="space-y-4">
                    <input type="hidden" name="anak_id" value={anak.id} />
                    <>
                        {/* Field Nama Anak */}
                        <div>
                            <label
                                htmlFor="nama"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('childFullName')}{' '}
                                <span
                                    className="text-danger font-bold ml-0.5"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                                    <User className="size-4 sm:size-5 text-slate-600 dark:text-slate-400 shrink-0" />
                                </span>
                                <input
                                    type="text"
                                    id="nama"
                                    name="nama"
                                    required
                                    maxLength={100}
                                    autoComplete="name"
                                    autoCapitalize="words"
                                    value={nama}
                                    onChange={(e) => setNama(e.target.value)}
                                    placeholder={t('childFullName')}
                                    aria-invalid={
                                        errors.nama ? true : undefined
                                    }
                                    aria-describedby={
                                        errors.nama ? 'nama-error' : undefined
                                    }
                                    className={inputBase}
                                />
                            </div>
                            {errors.nama && (
                                <p
                                    id="nama-error"
                                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                                >
                                    {errors.nama}
                                </p>
                            )}
                        </div>

                        {/* Field Tanggal Lahir */}
                        <div>
                            <label
                                htmlFor="tanggal_lahir"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('childBirth')}{' '}
                                <span
                                    className="text-danger font-bold ml-0.5"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <DatePicker
                                id="tanggal_lahir"
                                name="tanggal_lahir"
                                required
                                value={tanggalLahir}
                                locale={locale}
                                onChange={(iso) => {
                                    setTanggalLahir(iso);
                                    const suggested =
                                        inferJenjangDanKelasFromBirthDate(iso);
                                    if (suggested) {
                                        setJenjang(suggested.jenjang);
                                        setTingkat(suggested.tingkat);
                                    }
                                }}
                                ariaInvalid={
                                    errors.tanggal_lahir ? true : undefined
                                }
                                ariaDescribedby={
                                    errors.tanggal_lahir
                                        ? 'birth-error'
                                        : undefined
                                }
                            />
                            {errors.tanggal_lahir && (
                                <p
                                    id="birth-error"
                                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                                >
                                    {errors.tanggal_lahir}
                                </p>
                            )}
                        </div>

                        {/* Grid 2 Dropdown: Jenjang Pendidikan & Kelas — ala form tambah */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                            <div>
                                <label
                                    htmlFor="jenjang_terakhir"
                                    className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                                >
                                    {t('educationLevel')}{' '}
                                    <span
                                        className="text-danger font-bold ml-0.5"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </label>
                                <CardSelect
                                    id="jenjang_terakhir"
                                    name="jenjang_terakhir"
                                    required
                                    value={jenjang}
                                    onChange={(val) => {
                                        setJenjang(
                                            val as 'TK' | 'SD' | 'SMP' | 'SMA',
                                        );
                                        const opts =
                                            KELAS_OPTIONS[
                                                val as
                                                    'TK' | 'SD' | 'SMP' | 'SMA'
                                            ];
                                        if (
                                            opts &&
                                            opts.length > 0 &&
                                            !opts.some(
                                                (o) => o.value === tingkat,
                                            )
                                        ) {
                                            setTingkat(opts[0].value);
                                        }
                                    }}
                                    options={JENJANG_LIST}
                                    placeholder={t('selectEducationLevel')}
                                    modalTitle={t('educationLevel')}
                                    icon={
                                        <BookOpen className="size-4 sm:size-5 text-slate-600 dark:text-slate-400" />
                                    }
                                    ariaInvalid={Boolean(
                                        errors.jenjang_terakhir,
                                    )}
                                />
                                {errors.jenjang_terakhir && (
                                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                                        {errors.jenjang_terakhir}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="tingkat"
                                    className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                                >
                                    {t('classLevel')}{' '}
                                    <span
                                        className="text-danger font-bold ml-0.5"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                </label>
                                <CardSelect
                                    id="tingkat"
                                    name="tingkat"
                                    required
                                    value={tingkat}
                                    onChange={(val) => setTingkat(val)}
                                    disabled={!jenjang}
                                    options={currentKelasOptions}
                                    placeholder={t('selectClassPrompt')}
                                    modalTitle={t('classLevel')}
                                    icon={
                                        <BookOpen className="size-4 sm:size-5 text-slate-600 dark:text-slate-400" />
                                    }
                                    ariaInvalid={Boolean(errors.tingkat)}
                                />
                                {errors.tingkat && (
                                    <p className="mt-1 text-xs text-rose-600 dark:text-rose-400">
                                        {errors.tingkat}
                                    </p>
                                )}
                            </div>
                        </div>
                    </>

                    {/* KONTAK & KOMUNIKASI (Dapat Diubah Orang Tua Saat Belum Ada Kelas Aktif) */}
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/70 space-y-4">
                        {/* Field Nomor Telepon Anak */}
                        <div>
                            <label
                                htmlFor="nomor_telepon"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('childPhoneLabel')}{' '}
                                <span
                                    className="text-danger font-bold ml-0.5"
                                    aria-hidden="true"
                                >
                                    *
                                </span>
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                                    <Phone className="size-4 sm:size-5 text-slate-600 dark:text-slate-400 shrink-0" />
                                </span>
                                <input
                                    type="tel"
                                    id="nomor_telepon"
                                    name="nomor_telepon"
                                    required
                                    maxLength={PHONE_INPUT_MAX_LENGTH}
                                    inputMode="tel"
                                    autoComplete="tel"
                                    value={hpValue}
                                    onChange={(e) => setHpValue(sanitizePhoneInput(e.target.value))}
                                    placeholder={PHONE_PLACEHOLDER}
                                    aria-invalid={
                                        errors.nomor_telepon ? true : undefined
                                    }
                                    aria-describedby={
                                        errors.nomor_telepon
                                            ? 'phone-error'
                                            : undefined
                                    }
                                    className={inputBase}
                                />
                            </div>

                            {normalizedParentPhone && (
                                <div className="mt-2 flex justify-end">
                                    <label
                                        htmlFor="hp_sama"
                                        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-slate-50 dark:bg-slate-900/40 hover:bg-slate-100 dark:hover:bg-slate-800/60 border border-slate-200/80 dark:border-slate-800/80 transition-colors cursor-pointer select-none text-xs font-medium text-slate-600 dark:text-slate-400"
                                    >
                                        <span>{t('samePhone')}</span>
                                        <input
                                            id="hp_sama"
                                            type="checkbox"
                                            role="switch"
                                            checked={hpSama}
                                            onChange={(e) => {
                                                const checked =
                                                    e.target.checked;
                                                setHpSama(checked);
                                                if (checked) {
                                                    setHpValue(normalizedParentPhone);
                                                } else {
                                                    setHpValue('');
                                                }
                                            }}
                                            className="sr-only peer"
                                        />
                                        <span
                                            aria-hidden="true"
                                            className="w-7 h-4 rounded-full bg-slate-200 dark:bg-slate-700/60 peer-checked:bg-brand relative transition-colors cursor-pointer shrink-0 after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-3 after:h-3 after:rounded-full after:bg-white dark:after:bg-slate-900 after:transition-transform peer-checked:after:translate-x-3"
                                        />
                                    </label>
                                </div>
                            )}
                            {errors.nomor_telepon && (
                                <p
                                    id="phone-error"
                                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                                >
                                    {errors.nomor_telepon}
                                </p>
                            )}
                        </div>

                        {/* Field Email Notifikasi (Opsional) */}
                        <div>
                            <label
                                htmlFor="email_notifikasi"
                                className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                            >
                                {t('childEmail')}{' '}
                                <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                                    {t('optionalParen')}
                                </span>
                            </label>
                            <div className="relative">
                                <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                                    <Mail className="size-4 sm:size-5 text-slate-600 dark:text-slate-400 shrink-0" />
                                </span>
                                <input
                                    type="email"
                                    id="email_notifikasi"
                                    name="email_notifikasi"
                                    maxLength={255}
                                    inputMode="email"
                                    autoComplete="email"
                                    autoCorrect="off"
                                    autoCapitalize="none"
                                    spellCheck={false}
                                    value={emailValue}
                                    onChange={(e) =>
                                        setEmailValue(e.target.value)
                                    }
                                    placeholder={t('childEmail')}
                                    aria-invalid={
                                        errors.email_notifikasi
                                            ? true
                                            : undefined
                                    }
                                    aria-describedby={
                                        errors.email_notifikasi
                                            ? 'email-error'
                                            : undefined
                                    }
                                    className={inputBase}
                                />
                            </div>
                            {errors.email_notifikasi && (
                                <p
                                    id="email-error"
                                    className="mt-1 text-xs text-rose-600 dark:text-rose-400"
                                >
                                    {errors.email_notifikasi}
                                </p>
                            )}
                        </div>
                    </div>

                    {/* Global Error Banner */}
                    {state.error && (
                        <div
                            className="flex items-start gap-3 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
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
                            <div className="flex-1 leading-relaxed">
                                {state.error}
                            </div>
                        </div>
                    )}

                    {/* Action Buttons — identik form tambah */}
                    <div className="pt-2 space-y-2.5">
                        <button
                            type="submit"
                            disabled={pending}
                            className="w-full bg-brand hover:bg-brand-strong disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm sm:text-base font-semibold py-3 sm:py-3.5 rounded-xl shadow-md hover:shadow-lg transition-all duration-200 flex items-center justify-center active:scale-[0.99] cursor-pointer"
                        >
                            <span>
                                {pending ? t('processing') : tr('saveChanges')}
                            </span>
                        </button>

                        {onCancel ? (
                            <button
                                type="button"
                                onClick={onCancel}
                                className="w-full flex items-center justify-center py-2.5 sm:py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-slate-100 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.99] cursor-pointer shadow-xs"
                            >
                                <span>{tr('cancel')}</span>
                            </button>
                        ) : (
                            <Link
                                href="/children"
                                className="w-full flex items-center justify-center py-2.5 sm:py-3 px-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300 hover:text-slate-900 dark:hover:text-slate-100 text-xs sm:text-sm font-semibold transition-all duration-150 active:scale-[0.99] cursor-pointer shadow-xs"
                            >
                                <span>{tr('cancelBackChildren')}</span>
                            </Link>
                        )}
                    </div>
                </form>
            )}
        </div>
    );
}
