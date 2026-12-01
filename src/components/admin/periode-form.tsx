"use client";
import { useTranslations } from "next-intl";
import { useActionState, useTransition } from "react";
import { Field, Input, Select } from "@/components/ui/field";
import { Button } from "@/components/ui/button";
import { savePeriode, type AdminState } from "@/app/actions/admin";

const initial: AdminState = {};

export default function PeriodeForm({
  periodeId,
  defaults,
  onSuccess,
}: {
  periodeId?: number;
  defaults?: { nama: string; tanggalMulai: string; tanggalSelesai: string; status: string };
  onSuccess?: () => void;
}) {
  const t = useTranslations("adminForms");
  const [isPendingTransition, startTransition] = useTransition();
  const [state, formAction, pending] = useActionState(
    async (prev: AdminState, formData: FormData) => {
      const res = await savePeriode(prev, formData);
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
      {periodeId ? <input type="hidden" name="periode_id" value={periodeId} /> : null}
      <Field label={t("periode.name")} required error={err("nama")}>
        <Input name="nama" required maxLength={100} defaultValue={defaults?.nama ?? ""} placeholder={t("periode.example")} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("periode.start")} required error={err("tanggal_mulai")}>
          <Input type="date" name="tanggal_mulai" required defaultValue={defaults?.tanggalMulai ?? ""} />
        </Field>
        <Field label={t("periode.end")} required error={err("tanggal_selesai")}>
          <Input type="date" name="tanggal_selesai" required defaultValue={defaults?.tanggalSelesai ?? ""} />
        </Field>
      </div>
      <Field label={t("common.status")} required error={err("status")}>
        <Select name="status" defaultValue={defaults?.status ?? "dibuka"}>
          <option value="dibuka">{t("periodStatus.dibuka")}</option>
          <option value="ditutup">{t("periodStatus.ditutup")}</option>
          <option value="selesai">{t("periodStatus.selesai")}</option>
        </Select>
      </Field>
      {state.error ? <p className="rounded-xl bg-rose-50 dark:bg-rose-500/10 px-3 py-2 text-sm text-rose-700 dark:text-rose-300" role="alert">{state.error}</p> : null}
      {state.ok && !state.error ? <p className="rounded-xl bg-emerald-50 dark:bg-emerald-500/10 px-3 py-2 text-sm text-emerald-700 dark:text-emerald-300" role="status">{t("common.saved")}</p> : null}
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? t("common.saving") : t("common.save")}</Button>
      </div>
    </form>
  );
}
