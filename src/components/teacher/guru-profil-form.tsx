"use client";
import { useTranslations } from "next-intl";
import { useActionState } from "react";
import { Field, Input, Textarea } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { updateGuruProfile, type GuruState } from "@/app/actions/teacher";
import {
  PHONE_INPUT_MAX_LENGTH,
  PHONE_PLACEHOLDER,
  normalizePhoneForInput,
  sanitizePhoneInput,
} from "@/lib/format/phone";

const initial: GuruState = {};

export default function GuruProfilForm({
  defaults,
}: {
  defaults: { nama: string; alamat: string; nomorTelepon: string };
}) {
  const t = useTranslations("teacher");
  const [state, formAction, pending] = useActionState(updateGuruProfile, initial);
  const err = (k: string) => state.fieldErrors?.[k];
  return (
    <form action={formAction} className="space-y-4" noValidate>
      <Field label={t("name")} required error={err("nama")}>
        <Input name="nama" autoComplete="name" required maxLength={100} defaultValue={defaults.nama} />
      </Field>
      <Field label={t("addressOptional")} error={err("alamat")}>
        <Textarea name="alamat" autoComplete="street-address" rows={2} maxLength={500} defaultValue={defaults.alamat} />
      </Field>
      <Field label={t("phone")} required error={err("nomor_telepon")}>
        <Input
          name="nomor_telepon"
          type="tel"
          autoComplete="tel"
          required
          maxLength={PHONE_INPUT_MAX_LENGTH}
          inputMode="tel"
          placeholder={PHONE_PLACEHOLDER}
          defaultValue={normalizePhoneForInput(defaults.nomorTelepon)}
          onInput={(e) => {
            e.currentTarget.value = sanitizePhoneInput(e.currentTarget.value);
          }}
        />
      </Field>
      {state.error ? (
        <p className="rounded-xl bg-red-50 dark:bg-red-500/10 px-3 py-2 text-sm text-red-700 dark:text-red-300" role="alert">{state.error}</p>
      ) : null}
      {state.ok && !state.error ? (
        <p className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">{t("profileSaved")}</p>
      ) : null}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={pending}>{pending ? t("saving") : t("saveProfile")}</Button>
      </div>
    </form>
  );
}
