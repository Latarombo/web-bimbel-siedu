'use client';
import { useTranslations } from 'next-intl';

import { useActionState, useEffect } from 'react';
import { updateProfile, type ProfileState } from '@/app/actions/profile';
import { Field, Input, Textarea } from '@/components/ui/field';
import { Button } from '@/components/ui/button';
import { useFormDraft } from '@/hooks/use-form-draft';
import {
  PHONE_INPUT_MAX_LENGTH,
  PHONE_PLACEHOLDER,
  normalizePhoneForInput,
  sanitizePhoneInput,
} from '@/lib/format/phone';

const initial: ProfileState = {};

export default function ProfileForm({
  name,
  email,
  alamat,
  nomorTelepon,
}: {
  name: string;
  email: string;
  alamat: string;
  nomorTelepon: string;
}) {
  const t = useTranslations('auth');
  const [state, formAction, pending] = useActionState(updateProfile, initial);
  const errors = state.fieldErrors ?? {};

  const initialPhone = normalizePhoneForInput(nomorTelepon);

  const { draft, setDraftField, clearDraft } = useFormDraft('siedu_draft_profile', {
    name,
    nomor_telepon: initialPhone,
    alamat,
  });

  useEffect(() => {
    if (state.ok) {
      clearDraft();
    }
  }, [state.ok, clearDraft]);

  useEffect(() => {
    if (name && !draft.name) setDraftField('name', name);
  }, [name, draft.name, setDraftField]);

  useEffect(() => {
    if (initialPhone && !draft.nomor_telepon) setDraftField('nomor_telepon', initialPhone);
  }, [initialPhone, draft.nomor_telepon, setDraftField]);

  useEffect(() => {
    if (alamat && !draft.alamat) setDraftField('alamat', alamat);
  }, [alamat, draft.alamat, setDraftField]);

  return (
    <form action={formAction} className="space-y-5">
      {state.ok ? (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 px-4 py-3 text-sm text-emerald-800 dark:text-emerald-300"
        >
          <svg
            className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth={1.75} />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M9 12l2 2 4-4" />
          </svg>
          <div className="flex-1 leading-relaxed font-medium">{t('profileSaved')}</div>
        </div>
      ) : null}
      {state.error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-rose-200 dark:border-rose-500/30 bg-rose-50 dark:bg-rose-500/10 px-4 py-3 text-sm text-rose-800 dark:text-rose-300"
        >
          <svg
            className="h-5 w-5 shrink-0 text-rose-600 dark:text-rose-400 mt-0.5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth={1.75} />
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M12 8v4m0 4h.01" />
          </svg>
          <div className="flex-1 leading-relaxed">{state.error}</div>
        </div>
      ) : null}

      <Field label={t('email')} hint={t('emailReadOnly')}>
        <Input value={email} readOnly disabled aria-describedby="email-lock" />
      </Field>

      <Field label={t('fullName')} required error={errors.name}>
        <Input
          name="name"
          value={draft.name}
          onChange={(e) => setDraftField('name', e.target.value)}
          required
          maxLength={100}
          autoComplete="name"
          placeholder={t('identityName')}
        />
      </Field>

      <Field label={t('phone')} required error={errors.nomor_telepon}>
        <Input
          name="nomor_telepon"
          type="tel"
          inputMode="tel"
          required
          maxLength={PHONE_INPUT_MAX_LENGTH}
          value={draft.nomor_telepon}
          onChange={(e) => setDraftField('nomor_telepon', sanitizePhoneInput(e.target.value))}
          autoComplete="tel"
          placeholder={PHONE_PLACEHOLDER}
        />
      </Field>

      <Field label={t('address')} required error={errors.alamat}>
        <Textarea
          name="alamat"
          rows={3}
          required
          maxLength={500}
          value={draft.alamat}
          onChange={(e) => setDraftField('alamat', e.target.value)}
          placeholder={t('residentialAddress')}
        />
      </Field>

      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={pending} className="min-h-11 w-full sm:w-auto">
          {pending ? t('saving') : t('saveChanges')}
        </Button>
      </div>
    </form>
  );
}
