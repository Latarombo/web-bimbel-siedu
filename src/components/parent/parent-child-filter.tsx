"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import { FilterDropdown } from "@/components/ui/filter-dropdown";

export interface ChildFilterOption {
  id: number;
  nama: string;
  jenjangTerakhir?: string | null;
}

interface ParentChildFilterProps {
  anakList: ChildFilterOption[];
  selectedAnakId: number | null;
  basePath: string;
  preserveParams?: Record<string, string | undefined>;
  align?: "start" | "end" | "center";
  className?: string;
}

export function ParentChildFilter({
  anakList,
  selectedAnakId,
  basePath,
  preserveParams,
  align = "start",
  className,
}: ParentChildFilterProps) {
  const tr = useTranslations("parent");
  const router = useRouter();

  const options = useMemo(
    () => [
      { value: "all", label: tr("saAllChildren") },
      ...anakList.map((a) => ({
        value: String(a.id),
        label: a.jenjangTerakhir ? `${a.nama} (${a.jenjangTerakhir})` : a.nama,
      })),
    ],
    [anakList, tr],
  );

  const handleChange = (val: string) => {
    const params = new URLSearchParams();
    if (preserveParams) {
      for (const [k, v] of Object.entries(preserveParams)) {
        if (v) params.set(k, v);
      }
    }
    if (val !== "all") {
      params.set("anakId", val);
    }
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  return (
    <FilterDropdown
      value={selectedAnakId ? String(selectedAnakId) : "all"}
      onChange={handleChange}
      options={options}
      prefixLabel={`${tr("saFilterStudent")} `}
      ariaLabel={tr("saFilterStudent")}
      align={align}
      size="sm"
      className={className}
      triggerClassName="h-9 text-xs sm:text-sm"
      contentClassName="min-w-[200px]"
    />
  );
}
