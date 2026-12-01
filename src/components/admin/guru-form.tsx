"use client";
import { useTranslations } from "next-intl";
import { useActionState, useTransition } from "react";
import { Field, Input } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { saveGuru, type AdminState } from "@/app/actions/admin";
import {
  PHONE_INPUT_MAX_LENGTH,
  PHONE_PLACEHOLDER,
  normalizePhoneForInput,
  sanitizePhoneInput,
} from "@/lib/format/phone";

const initial: AdminState = {};

export default function GuruForm({
  guruId,
  defaults,
  onSuccess,
}: {
  guruId?: number;
  defaults?: { nama: string; email: string; alamat: string; nomorTelepon: string };
  onSuccess?: () => void;
}) {
  const t = useTranslations("adminForms");
  const [isPendingTransition, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(
    async (prev: AdminState, formData: FormData) => {
      const res = await saveGuru(prev, formData);
      if (res.ok && !res.error && onSuccess) onSuccess();
      return res;
    },
    initial,
  );
  const isSubmitting = pending || isPendingTransition;
  const err = (k: string) => state.fieldErrors?.[k];
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const formData = new FormData(e.currentTarget);
        startTransition(() => {
          formAction(formData);
        });
      }}
      className="space-y-4"
      noValidate
    >
      {guruId ? <input type="hidden" name="guru_id" value={guruId} /> : null}
      <Field label={t("guru.name")} required error={err("nama")}>
        <Input name="nama" required maxLength={100} defaultValue={defaults?.nama ?? ""} />
      </Field>
      <Field label={t("guru.email")} required error={err("email")}>
        <Input type="email" name="email" required maxLength={255} defaultValue={defaults?.email ?? ""} />
      </Field>
      <Field label={guruId ? t("guru.passwordNew") : t("guru.password")} required={!guruId} error={err("password")}>
        <Input type="password" name="password" minLength={8} maxLength={72} required={!guruId} placeholder={t("guru.passwordHint")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("guru.address")} error={err("alamat")}>
          <Input name="alamat" maxLength={500} defaultValue={defaults?.alamat ?? ""} />
        </Field>
        <Field label={t("guru.phone")} required error={err("nomor_telepon")}>
          <Input
            name="nomor_telepon"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            required
            maxLength={PHONE_INPUT_MAX_LENGTH}
            placeholder={PHONE_PLACEHOLDER}
            defaultValue={normalizePhoneForInput(defaults?.nomorTelepon)}
            onInput={(e) => {
              e.currentTarget.value = sanitizePhoneInput(e.currentTarget.value);
            }}
          />
        </Field>
      </div>
      {state.error ? <p className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300" role="alert">{state.error}</p> : null}
      {state.ok && !state.error ? <p className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">{t("common.saved")}</p> : null}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? t("common.saving") : t("common.save")}</Button>
      </div>
    </form>
  );
}
