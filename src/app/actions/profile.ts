'use server';
import { getTranslations } from 'next-intl/server';
import { revalidatePath } from 'next/cache';
import bcrypt from 'bcryptjs';
import { getLocaleDariCookie } from '@/i18n/locale';
import { getPathname } from '@/i18n/navigation';

import { z } from 'zod';
import { auth, signOut } from '@/lib/auth';
import { hasPasswordHash } from '@/lib/auth/password';
import { consumeRateLimit } from '@/lib/rate-limit-server';
import { db } from '@/prisma/db';
import {
    validateIndonesianPhone,
    getPhoneLookupVariants,
} from '@/lib/format/phone';

const schema = (t: Awaited<ReturnType<typeof getTranslations<'auth'>>>) =>
    z.object({
        name: z
            .string({ error: t('invalidField') })
            .trim()
            .min(2, t('nameMin'))
            .max(100, t('nameMax')),
        alamat: z
            .string({ error: t('invalidField') })
            .trim()
            .min(5, t('streetAddressRequired'))
            .max(500, t('addressMax')),
        nomor_telepon: z
            .string({ error: t('invalidField') })
            .trim()
            .min(10, t('phoneMinDigits'))
            .max(15, t('phoneMax')),
    });

export type ProfileState = {
    ok?: boolean;
    error?: string;
    fieldErrors?: Record<string, string>;
    name?: string;
    alamat?: string;
    nomor_telepon?: string;
};

// C12 — Edit Account Profile. Email TIDAK bisa diubah di sini (butuh alur verifikasi
// email yang belum ada); tampil read-only di form.
export async function updateProfile(
    _prev: ProfileState,
    formData: FormData,
): Promise<ProfileState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'auth' });
    const session = await auth();
    if (!session?.user || session.user.role !== 'orang_tua')
        return { error: t('sessionExpired') };

    const raw = {
        name: String(formData.get('name') ?? ''),
        alamat: String(formData.get('alamat') ?? ''),
        nomor_telepon: String(formData.get('nomor_telepon') ?? ''),
    };
    const parsed = schema(t).safeParse(raw);
    if (!parsed.success) {
        const fieldErrors: Record<string, string> = {};
        for (const issue of parsed.error.issues)
            fieldErrors[String(issue.path[0])] ??= issue.message;
        return { error: t('checkProfile'), fieldErrors, ...raw };
    }

    const phoneRes = validateIndonesianPhone(parsed.data.nomor_telepon);
    if (!phoneRes.valid) {
        return {
            error: t('checkProfile'),
            fieldErrors: {
                nomor_telepon: t(phoneRes.errorKey ?? 'phoneCharacters'),
            },
            ...raw,
        };
    }

    const normalizedPhone = phoneRes.normalized!;
    const lookupVariants = getPhoneLookupVariants(normalizedPhone);
    const existingUser = await db.orm.public.User.where((u) =>
        u.nomorTelepon.in(lookupVariants),
    ).first();
    if (existingUser && existingUser.id !== Number(session.user.id)) {
        return {
            error: t('checkProfile'),
            fieldErrors: { nomor_telepon: t('phoneAlreadyUsed') },
            ...raw,
        };
    }

    await db.orm.public.User.where({ id: Number(session.user.id) }).update({
        name: parsed.data.name,
        alamat: parsed.data.alamat || null,
        nomorTelepon: normalizedPhone,
    });
    return {
        ok: true,
        name: parsed.data.name,
        alamat: raw.alamat,
        nomor_telepon: normalizedPhone,
    };
}

export type PasswordState = {
    ok?: boolean;
    mode?: 'created' | 'updated';
    error?: string;
    fieldErrors?: Record<string, string>;
};

export async function savePassword(
    _prev: PasswordState,
    formData: FormData,
): Promise<PasswordState> {
    const locale = await getLocaleDariCookie();
    const t = await getTranslations({ locale, namespace: 'auth' });
    const session = await auth();
    if (!session?.user || session.user.role !== 'orang_tua') {
        return { error: t('sessionExpired') };
    }

    const user = await db.orm.public.User.where({
        id: Number(session.user.id),
    }).first();
    if (!user) {
        return { error: t('sessionExpired') };
    }

    const alreadyHasPassword = hasPasswordHash(user.password);
    const currentPassword = String(formData.get('current_password') ?? '');
    const newPassword = String(formData.get('new_password') ?? '');
    const confirmPassword = String(formData.get('confirm_password') ?? '');

    const fieldErrors: Record<string, string> = {};
    if (alreadyHasPassword && !currentPassword) {
        fieldErrors.current_password = t('passwordSecurity.currentPasswordRequired');
    }
    if (newPassword.length < 8) {
        fieldErrors.new_password = t('passwordMin');
    } else if (newPassword.length > 72) {
        fieldErrors.new_password = t('passwordMax');
    }
    if (newPassword !== confirmPassword) {
        fieldErrors.confirm_password = t('passwordMismatch');
    }
    if (Object.keys(fieldErrors).length > 0) {
        return { error: t('checkForm'), fieldErrors };
    }

    if (alreadyHasPassword) {
        const rate = await consumeRateLimit(
            `pwd_change:${user.id}`,
            5,
            15 * 60 * 1000,
        );
        if (!rate.allowed) {
            return {
                error: t('passwordSecurity.rateLimit', {
                    seconds: rate.retryAfterSeconds,
                }),
            };
        }
        const matches = await bcrypt.compare(currentPassword, user.password);
        if (!matches) {
            return {
                error: t('checkForm'),
                fieldErrors: {
                    current_password: t('passwordSecurity.currentPasswordWrong'),
                },
            };
        }
        if (newPassword === currentPassword) {
            return {
                error: t('checkForm'),
                fieldErrors: {
                    new_password: t('passwordSecurity.newPasswordMustDiffer'),
                },
            };
        }
    }

    const hashedPassword = await bcrypt.hash(newPassword, 10);
    const nowIso = new Date().toISOString();

    if (!alreadyHasPassword) {
        await db.orm.public.User.where({ id: user.id }).update({
            password: hashedPassword,
            updatedAt: nowIso,
        });
        revalidatePath('/[locale]/profile', 'page');
        return { ok: true, mode: 'created' };
    }

    await db.orm.public.User.where({ id: user.id }).update({
        password: hashedPassword,
        tokenVersion: (user.tokenVersion ?? 0) + 1,
        updatedAt: nowIso,
    });

    await signOut({
        redirectTo: `${getPathname({ href: '/login', locale })}?reset=success`,
    });
    return { ok: true, mode: 'updated' };
}
