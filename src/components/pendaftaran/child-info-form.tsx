'use client';

import { useTranslations, useLocale } from 'next-intl';
import { useActionState, useEffect, useState } from 'react';
import { Link } from '@/i18n/navigation';
import { saveChildInfo, type ChildInfoState } from '@/app/actions/child-info';
import { DatePicker } from '@/components/ui/date-picker';
import { CardSelect } from '@/components/ui/card-select';
import { useFormDraft } from '@/hooks/use-form-draft';
import {
    PHONE_INPUT_MAX_LENGTH,
    PHONE_PLACEHOLDER,
    normalizePhoneForInput,
    sanitizePhoneInput,
} from '@/lib/format/phone';

const initial: ChildInfoState = {};

interface ChildDraft {
    nama: string;
    tanggal_lahir: string;
    jenjang_terakhir: 'TK' | 'SD' | 'SMP' | 'SMA' | '';
    tingkat: string;
    nomor_telepon: string;
    email_notifikasi: string;
    hpSama: boolean;
}

// Tanggal hari ini di zona WIB
function hariIniWIB(): string {
    const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Asia/Jakarta',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    }).formatToParts(new Date());
    const g = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
    return `${g('year')}-${g('month')}-${g('day')}`;
}

export const KELAS_OPTIONS = {
    TK: [
        { value: 'TK A', label: 'TK A', labelKey: 'kindergartenLabel', labelValue: 'A' },
        { value: 'TK B', label: 'TK B', labelKey: 'kindergartenLabel', labelValue: 'B' },
    ],
    SD: [
        { value: 'Kelas 1', label: 'Kelas 1', labelKey: 'gradeLabel', labelValue: 1 },
        { value: 'Kelas 2', label: 'Kelas 2', labelKey: 'gradeLabel', labelValue: 2 },
        { value: 'Kelas 3', label: 'Kelas 3', labelKey: 'gradeLabel', labelValue: 3 },
        { value: 'Kelas 4', label: 'Kelas 4', labelKey: 'gradeLabel', labelValue: 4 },
        { value: 'Kelas 5', label: 'Kelas 5', labelKey: 'gradeLabel', labelValue: 5 },
        { value: 'Kelas 6', label: 'Kelas 6', labelKey: 'gradeLabel', labelValue: 6 },
    ],
    SMP: [
        { value: 'Kelas 7', label: 'Kelas 7', labelKey: 'gradeLabel', labelValue: 7 },
        { value: 'Kelas 8', label: 'Kelas 8', labelKey: 'gradeLabel', labelValue: 8 },
        { value: 'Kelas 9', label: 'Kelas 9', labelKey: 'gradeLabel', labelValue: 9 },
    ],
    SMA: [
        { value: 'Kelas 10', label: 'Kelas 10', labelKey: 'gradeLabel', labelValue: 10 },
        { value: 'Kelas 11', label: 'Kelas 11', labelKey: 'gradeLabel', labelValue: 11 },
        { value: 'Kelas 12', label: 'Kelas 12', labelKey: 'gradeLabel', labelValue: 12 },
    ],
} as const;

// Menghitung estimasi jenjang & kelas berdasarkan usia dari tanggal lahir
export function inferJenjangDanKelasFromBirthDate(birthDateStr: string): {
    jenjang: 'TK' | 'SD' | 'SMP' | 'SMA';
    tingkat: string;
} | null {
    if (!birthDateStr) return null;
    const parts = birthDateStr.split('-');
    if (parts.length !== 3) return null;
    const birthYear = parseInt(parts[0], 10);
    const birthMonth = parseInt(parts[1], 10) - 1;
    const birthDay = parseInt(parts[2], 10);
    if (isNaN(birthYear) || isNaN(birthMonth) || isNaN(birthDay)) return null;

    const today = new Date();
    let age = today.getFullYear() - birthYear;
    const m = today.getMonth() - birthMonth;
    if (m < 0 || (m === 0 && today.getDate() < birthDay)) {
        age--;
    }

    if (age <= 4) return { jenjang: 'TK', tingkat: 'TK A' };
    if (age <= 6) return { jenjang: 'TK', tingkat: 'TK B' };
    if (age === 7) return { jenjang: 'SD', tingkat: 'Kelas 1' };
    if (age === 8) return { jenjang: 'SD', tingkat: 'Kelas 2' };
    if (age === 9) return { jenjang: 'SD', tingkat: 'Kelas 3' };
    if (age === 10) return { jenjang: 'SD', tingkat: 'Kelas 4' };
    if (age === 11) return { jenjang: 'SD', tingkat: 'Kelas 5' };
    if (age === 12) return { jenjang: 'SD', tingkat: 'Kelas 6' };
    if (age === 13) return { jenjang: 'SMP', tingkat: 'Kelas 7' };
    if (age === 14) return { jenjang: 'SMP', tingkat: 'Kelas 8' };
    if (age === 15) return { jenjang: 'SMP', tingkat: 'Kelas 9' };
    if (age === 16) return { jenjang: 'SMA', tingkat: 'Kelas 10' };
    if (age === 17) return { jenjang: 'SMA', tingkat: 'Kelas 11' };
    return { jenjang: 'SMA', tingkat: 'Kelas 12' };
}

// Ikon inline kecil di kiri input — feather-style
function FieldIcon({ d }: { d: string }) {
    return (
        <svg
            className="w-5 h-5 text-slate-600 dark:text-slate-400 shrink-0"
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
                d={d}
            />
        </svg>
    );
}

const ICON_USER =
    'M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z';
const ICON_PHONE =
    'M3 5a2 2 0 012-2h3.28a1 1 0 01.948.684l1.498 4.493a1 1 0 01-.502 1.21l-2.257 1.13a11.042 11.042 0 005.516 5.516l1.13-2.257a1 1 0 011.21-.502l4.493 1.498a1 1 0 01.684.949V19a2 2 0 01-2 2h-1C9.716 21 3 14.284 3 6V5z';
const ICON_MAIL =
    'M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z';
const ICON_GRADUATION =
    'M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14zm-4 6v-7.5';

export default function ChildInfoForm({
    parentPhone = '',
    title,
    subtitle,
    submitLabel,
    redirectTo,
    backHref,
    backLabel,
    showSkip = true,
    isModal = false,
    onSuccess,
    onCancel,
}: {
    parentPhone?: string;
    title?: string;
    subtitle?: string;
    submitLabel?: string;
    redirectTo?: string;
    backHref?: string;
    backLabel?: string;
    showSkip?: boolean;
    isModal?: boolean;
    onSuccess?: () => void;
    onCancel?: () => void;
}) {
    const t = useTranslations('auth');
    const tg = useTranslations('public');
    const locale = useLocale();

    const JENJANG_LIST = [
        { value: 'TK', label: 'TK' },
        { value: 'SD', label: 'SD' },
        { value: 'SMP', label: 'SMP' },
        { value: 'SMA', label: 'SMA' },
    ] as const;

    const [state, formAction, pending] = useActionState(saveChildInfo, initial);
    const errors = state.fieldErrors ?? {};

    useEffect(() => {
        if (state.ok && onSuccess) {
            onSuccess();
        }
    }, [state.ok, onSuccess]);

    const normalizedParentPhone = normalizePhoneForInput(parentPhone);
    const ortuPunyaHp = normalizedParentPhone !== '';

    const [draft, setDraftField, setMultipleDraft] = useFormDraft<ChildDraft>(
        'siedu_draft_child_info',
        {
            nama: state.nama ?? '',
            tanggal_lahir: state.tanggal_lahir ?? '',
            jenjang_terakhir:
                (state.jenjang_terakhir as 'TK' | 'SD' | 'SMP' | 'SMA' | '') ??
                '',
            tingkat: state.tingkat ?? '',
            nomor_telepon: state.nomor_telepon ?? '',
            email_notifikasi: state.email_notifikasi ?? '',
            hpSama: ortuPunyaHp,
        },
    );

    // Tanggal lahir & Jenjang & Kelas/Tingkat
    const [tanggalLahir, setTanggalLahir] = useState(draft.tanggal_lahir);
    const [jenjang, setJenjang] = useState<'TK' | 'SD' | 'SMP' | 'SMA' | ''>(
        draft.jenjang_terakhir,
    );
    const [tingkat, setTingkat] = useState(draft.tingkat);
    const [nama, setNama] = useState(draft.nama);
    const [emailNotifikasi, setEmailNotifikasi] = useState(
        draft.email_notifikasi,
    );

    // Toggle "No. HP anak sama dengan orang tua"
    const [hpSama, setHpSama] = useState(draft.hpSama);
    const [hpValue, setHpValue] = useState(draft.nomor_telepon);
    const hpTerkunci = hpSama && ortuPunyaHp;

    // Sinkronkan state lokal saat draft berubah
    const [prevDraft, setPrevDraft] = useState(draft);
    if (draft !== prevDraft) {
        setPrevDraft(draft);
        if (draft.nama) setNama(draft.nama);
        if (draft.tanggal_lahir) setTanggalLahir(draft.tanggal_lahir);
        if (draft.jenjang_terakhir) setJenjang(draft.jenjang_terakhir);
        if (draft.tingkat) setTingkat(draft.tingkat);
        if (draft.nomor_telepon) setHpValue(draft.nomor_telepon);
        if (draft.email_notifikasi) setEmailNotifikasi(draft.email_notifikasi);
        if (typeof draft.hpSama === 'boolean') setHpSama(draft.hpSama);
    }

    const [prevServerFields, setPrevServerFields] = useState({
        tanggal_lahir: state.tanggal_lahir,
        jenjang_terakhir: state.jenjang_terakhir,
        tingkat: state.tingkat,
    });
    if (
        state.tanggal_lahir !== prevServerFields.tanggal_lahir ||
        state.jenjang_terakhir !== prevServerFields.jenjang_terakhir ||
        state.tingkat !== prevServerFields.tingkat
    ) {
        setPrevServerFields({
            tanggal_lahir: state.tanggal_lahir,
            jenjang_terakhir: state.jenjang_terakhir,
            tingkat: state.tingkat,
        });
        if (state.tanggal_lahir) {
            setTanggalLahir(state.tanggal_lahir);
        }
        if (state.jenjang_terakhir) {
            setJenjang(state.jenjang_terakhir as 'TK' | 'SD' | 'SMP' | 'SMA');
        }
        if (state.tingkat) {
            setTingkat(state.tingkat);
        }
    }

    const handleDateChange = (date: string) => {
        setTanggalLahir(date);
        const suggested = inferJenjangDanKelasFromBirthDate(date);
        if (suggested) {
            setJenjang(suggested.jenjang);
            setTingkat(suggested.tingkat);
            setMultipleDraft({
                tanggal_lahir: date,
                jenjang_terakhir: suggested.jenjang,
                tingkat: suggested.tingkat,
            });
        } else {
            setDraftField('tanggal_lahir', date);
        }
    };

    const handleJenjangChange = (newJenjang: 'TK' | 'SD' | 'SMP' | 'SMA') => {
        setJenjang(newJenjang);
        const opts = KELAS_OPTIONS[newJenjang];
        const newTingkat = opts && opts.length > 0 ? opts[0].value : '';
        if (newTingkat) {
            setTingkat(newTingkat);
            setMultipleDraft({
                jenjang_terakhir: newJenjang,
                tingkat: newTingkat,
            });
        } else {
            setDraftField('jenjang_terakhir', newJenjang);
        }
    };

    const inputBase =
        'w-full h-11 pl-10 sm:pl-11 pr-4 text-base sm:text-sm text-slate-800 border rounded-xl focus:outline-none focus:ring-2 focus:ring-brand/15 focus:border-brand transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500 bg-white dark:bg-slate-900';

    const currentKelasOptions = jenjang ? KELAS_OPTIONS[jenjang] : [];

    return (
        <div
            className={
                isModal
                    ? 'w-full'
                    : 'bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-8 sm:p-10 w-full max-w-md mx-auto transition-all'
            }
        >
            {!isModal && (
                <>
                    <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100 mb-2">
                        {title ?? t('childTitle')}
                    </h2>
                    {subtitle ? (
                        <p className="text-sm text-slate-600 dark:text-slate-400 mb-6 leading-relaxed">
                            {subtitle}
                        </p>
                    ) : (
                        <div className="mb-6" />
                    )}
                </>
            )}

            <form action={formAction} className="space-y-5">
                {isModal ? (
                    <input type="hidden" name="no_redirect" value="1" />
                ) : redirectTo ? (
                    <input
                        type="hidden"
                        name="redirect_to"
                        value={redirectTo}
                    />
                ) : null}

                {/* Nama Lengkap Anak — wajib */}
                <div>
                    <label
                        htmlFor="nama"
                        className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                        {t('childFullName')}{' '}
                        <span className="text-danger" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                            <FieldIcon d={ICON_USER} />
                        </span>
                        <input
                            id="nama"
                            name="nama"
                            type="text"
                            required
                            maxLength={100}
                            autoComplete="off"
                            placeholder={t('childFullName')}
                            value={nama}
                            onChange={(e) => {
                                setNama(e.target.value);
                                setDraftField('nama', e.target.value);
                            }}
                            aria-invalid={errors.nama ? true : undefined}
                            aria-describedby={
                                errors.nama ? 'nama-error' : undefined
                            }
                            className={`${inputBase} ${
                                errors.nama
                                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-200 dark:border-slate-800'
                            }`}
                        />
                    </div>
                    {errors.nama ? (
                        <p
                            id="nama-error"
                            className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                        >
                            {errors.nama}
                        </p>
                    ) : null}
                </div>

                {/* Tanggal Lahir — wajib */}
                <div>
                    <label
                        htmlFor="tanggal_lahir"
                        className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                        {t('childBirth')}{' '}
                        <span className="text-danger" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <DatePicker
                        id="tanggal_lahir"
                        name="tanggal_lahir"
                        value={tanggalLahir}
                        onChange={handleDateChange}
                        max={hariIniWIB()}
                        placeholder={t('pickBirthDate')}
                        locale={locale}
                        required
                        ariaInvalid={errors.tanggal_lahir ? true : undefined}
                        ariaDescribedby={
                            errors.tanggal_lahir ? 'tgl-error' : undefined
                        }
                    />
                    {errors.tanggal_lahir ? (
                        <p
                            id="tgl-error"
                            className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                        >
                            {errors.tanggal_lahir}
                        </p>
                    ) : null}
                </div>

                {/* Grid 2 Dropdown: 1. Jenjang Pendidikan & 2. Kelas */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4">
                    {/* 1. Jenjang Pendidikan */}
                    <div>
                        <label
                            htmlFor="jenjang_terakhir"
                            className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            {t('educationLevel')}{' '}
                            <span className="text-danger" aria-hidden="true">
                                *
                            </span>
                        </label>
                        <CardSelect
                            id="jenjang_terakhir"
                            name="jenjang_terakhir"
                            required
                            size="md"
                            value={jenjang}
                            onChange={(val) =>
                                handleJenjangChange(
                                    val as 'TK' | 'SD' | 'SMP' | 'SMA',
                                )
                            }
                            options={JENJANG_LIST}
                            placeholder={t('selectEducationLevel')}
                            modalTitle={t('educationLevel')}
                            icon={<FieldIcon d={ICON_GRADUATION} />}
                            ariaInvalid={Boolean(errors.jenjang_terakhir)}
                            ariaDescribedby={
                                errors.jenjang_terakhir
                                    ? 'jenjang-error'
                                    : undefined
                            }
                        />
                        {errors.jenjang_terakhir ? (
                            <p
                                id="jenjang-error"
                                className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                            >
                                {errors.jenjang_terakhir}
                            </p>
                        ) : null}
                    </div>

                    {/* 2. Kelas */}
                    <div>
                        <label
                            htmlFor="tingkat"
                            className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                        >
                            {t('classLevel')}{' '}
                            <span className="text-danger" aria-hidden="true">
                                *
                            </span>
                        </label>
                        <CardSelect
                            id="tingkat"
                            name="tingkat"
                            required
                            size="md"
                            value={tingkat}
                            onChange={(val) => {
                                setTingkat(val);
                                setDraftField('tingkat', val);
                            }}
                            disabled={!jenjang}
                            options={currentKelasOptions.map((opt) => ({
                                value: opt.value,
                                label: tg(opt.labelKey, { grade: opt.labelValue }),
                            }))}
                            placeholder={t('selectClassPrompt')}
                            modalTitle={t('classLevel')}
                            icon={<FieldIcon d={ICON_USER} />}
                            ariaInvalid={Boolean(errors.tingkat)}
                            ariaDescribedby={
                                errors.tingkat ? 'tingkat-error' : undefined
                            }
                        />
                        {errors.tingkat ? (
                            <p
                                id="tingkat-error"
                                className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                            >
                                {errors.tingkat}
                            </p>
                        ) : null}
                    </div>
                </div>

                {/* Nomor Telepon Anak — wajib, bisa disamakan dengan orang tua */}
                <div>
                    <label
                        htmlFor="nomor_telepon"
                        className="block text-sm font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                    >
                        {t('childPhoneLabel')}{' '}
                        <span className="text-danger" aria-hidden="true">
                            *
                        </span>
                    </label>
                    <div className="relative">
                        <span className="absolute inset-y-0 left-0 flex items-center pl-3.5 pointer-events-none">
                            <FieldIcon d={ICON_PHONE} />
                        </span>
                        <input
                            id="nomor_telepon"
                            name="nomor_telepon"
                            type="tel"
                            inputMode="tel"
                            required
                            maxLength={PHONE_INPUT_MAX_LENGTH}
                            autoComplete="off"
                            placeholder={PHONE_PLACEHOLDER}
                            value={hpTerkunci ? normalizedParentPhone : hpValue}
                            onChange={(e) => {
                                const cleaned = sanitizePhoneInput(e.target.value);
                                setHpValue(cleaned);
                                setDraftField('nomor_telepon', cleaned);
                            }}
                            readOnly={hpTerkunci}
                            aria-readonly={hpTerkunci}
                            aria-invalid={
                                errors.nomor_telepon ? true : undefined
                            }
                            aria-describedby={
                                errors.nomor_telepon ? 'hp-error' : undefined
                            }
                            className={`${inputBase} ${
                                errors.nomor_telepon
                                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-200 dark:border-slate-800'
                            } ${hpTerkunci ? 'bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400' : ''}`}
                        />
                    </div>
                    {ortuPunyaHp && (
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
                                        const checked = e.target.checked;
                                        setHpSama(checked);
                                        setDraftField('hpSama', checked);
                                        if (!checked) {
                                            setHpValue('');
                                            setDraftField('nomor_telepon', '');
                                        } else {
                                            setHpValue(normalizedParentPhone);
                                            setDraftField(
                                                'nomor_telepon',
                                                normalizedParentPhone,
                                            );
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
                    {errors.nomor_telepon ? (
                        <p
                            id="hp-error"
                            className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                        >
                            {errors.nomor_telepon}
                        </p>
                    ) : null}
                </div>

                {/* Email Anak — opsional, HANYA untuk notifikasi (BR#25) */}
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
                            <FieldIcon d={ICON_MAIL} />
                        </span>
                        <input
                            id="email_notifikasi"
                            name="email_notifikasi"
                            type="email"
                            maxLength={255}
                            autoComplete="off"
                            placeholder={t('childEmail')}
                            value={emailNotifikasi}
                            onChange={(e) => {
                                setEmailNotifikasi(e.target.value);
                                setDraftField(
                                    'email_notifikasi',
                                    e.target.value,
                                );
                            }}
                            aria-invalid={
                                errors.email_notifikasi ? true : undefined
                            }
                            aria-describedby={
                                errors.email_notifikasi
                                    ? 'email-error'
                                    : undefined
                            }
                            className={`${inputBase} ${
                                errors.email_notifikasi
                                    ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/15'
                                    : 'border-slate-200 dark:border-slate-800'
                            }`}
                        />
                    </div>
                    {errors.email_notifikasi ? (
                        <p
                            id="email-error"
                            className="mt-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium"
                        >
                            {errors.email_notifikasi}
                        </p>
                    ) : null}
                </div>

                {state.error ? (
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
                ) : null}

                {/* Action Buttons: Tombol Utama (w-full) & Tombol Sekunder / Lewati (Link Teks Bersih — Opsi A) */}
                <div className="pt-2">
                    <button
                        type="submit"
                        disabled={pending}
                        className="w-full bg-brand hover:bg-brand-strong disabled:opacity-60 disabled:cursor-not-allowed text-white text-sm font-semibold py-3 rounded-lg transition-colors duration-200 flex items-center justify-center cursor-pointer shadow-xs"
                    >
                        <span>
                            {pending
                                ? t('processing')
                                : (submitLabel ?? t('createChild'))}
                        </span>
                    </button>
                </div>

                {onCancel ? (
                    <div className="text-center">
                        <button
                            type="button"
                            onClick={onCancel}
                            className="w-full py-2.5 px-4 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
                        >
                            {backLabel ?? t('cancel')}
                        </button>
                    </div>
                ) : backHref ? (
                    <div className="mt-6 text-center">
                        <Link
                            href={backHref}
                            className="inline-block text-sm font-semibold text-brand hover:text-brand-strong transition-colors cursor-pointer"
                        >
                            {backLabel ?? t('cancelBackDashboard')}
                        </Link>
                    </div>
                ) : showSkip ? (
                    <div className="mt-6 text-center">
                        <Link
                            href="/home"
                            className="inline-block text-sm font-semibold text-brand hover:text-brand-strong transition-colors cursor-pointer"
                        >
                            {t('skipChildStep')}
                        </Link>
                    </div>
                ) : null}
            </form>
        </div>
    );
}
