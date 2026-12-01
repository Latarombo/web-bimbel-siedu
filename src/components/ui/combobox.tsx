"use client";

import * as React from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import { useFieldContext } from "@/components/ui/field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";

export interface ComboboxOption {
  value: string;
  label: string;
  description?: string;
  keywords?: string[];
  disabled?: boolean;
}

export interface ComboboxProps {
  id?: string;
  name?: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  options: readonly ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  portal?: boolean;
}

/**
 * Searchable single-select Combobox (shadcn Popover + Command / cmdk).
 * Mendukung FieldContext (label/error/hint), hidden input FormData, dan NativeDialog top-layer.
 */
export function Combobox({
  id,
  name,
  value: controlledValue,
  defaultValue = "",
  onValueChange,
  options,
  placeholder,
  searchPlaceholder,
  emptyText,
  disabled = false,
  required = false,
  className,
  portal,
}: ComboboxProps) {
  const t = useTranslations("common");
  const ctx = useFieldContext();
  const listboxId = React.useId();
  const resolvedId = id ?? ctx?.id;
  const resolvedDescribedBy = ctx?.hasError
    ? ctx.errorId
    : ctx?.hasHint
      ? ctx.hintId
      : undefined;

  const isControlled = controlledValue !== undefined;
  const [internalValue, setInternalValue] = React.useState(defaultValue);
  const currentValue = isControlled ? controlledValue : internalValue;

  const [open, setOpen] = React.useState(false);

  const selectedOption = React.useMemo(
    () => options.find((opt) => opt.value === currentValue),
    [options, currentValue]
  );

  const handleSelect = (nextValue: string) => {
    if (!isControlled) {
      setInternalValue(nextValue);
    }
    onValueChange?.(nextValue);
    setOpen(false);
  };

  return (
    <div className={cn("relative w-full", className)}>
      {name ? (
        <input
          type="hidden"
          name={name}
          value={currentValue}
          required={required}
        />
      ) : null}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            id={resolvedId}
            type="button"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-required={required || undefined}
            aria-describedby={resolvedDescribedBy}
            aria-invalid={ctx?.hasError || undefined}
            disabled={disabled}
            className={cn(
              "flex w-full items-center justify-between gap-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 px-3 sm:px-4 h-11 sm:h-10 text-left text-base sm:text-sm text-slate-900 dark:text-slate-100 transition-colors cursor-pointer select-none",
              "hover:border-slate-400 dark:hover:border-slate-500 hover:bg-slate-50/70 dark:hover:bg-slate-800/60",
              "focus-visible:outline-none focus-visible:border-brand focus-visible:ring-2 focus-visible:ring-brand/20",
              "disabled:opacity-50 disabled:pointer-events-none",
              ctx?.hasError &&
                "border-rose-500 focus-visible:border-rose-600 focus-visible:ring-rose-500/20"
            )}
          >
            <span
              className={cn(
                "truncate min-w-0",
                !selectedOption && "text-slate-400 dark:text-slate-500"
              )}
            >
              {selectedOption ? selectedOption.label : (placeholder ?? t("selectPlaceholder"))}
            </span>
            <ChevronsUpDown
              className="size-4 shrink-0 text-slate-400 dark:text-slate-500"
              aria-hidden="true"
            />
          </button>
        </PopoverTrigger>

        <PopoverContent
          portal={portal}
          align="start"
          className="w-[var(--radix-popover-trigger-width)] min-w-[14rem] p-0"
        >
          <Command>
            <CommandInput placeholder={searchPlaceholder ?? t("searchOptions")} />
            <CommandList id={listboxId}>
              <CommandEmpty>{emptyText ?? t("noMatchingOptions")}</CommandEmpty>
              <CommandGroup>
                {options.map((opt) => {
                  const isSelected = opt.value === currentValue;
                  return (
                    <CommandItem
                      key={opt.value}
                      value={`${opt.label} ${opt.value}`}
                      keywords={opt.keywords}
                      disabled={opt.disabled}
                      onSelect={() => handleSelect(opt.value)}
                    >
                      <div className="flex min-w-0 flex-1 flex-col">
                        <span className="truncate font-medium">{opt.label}</span>
                        {opt.description ? (
                          <span className="truncate text-xs text-slate-500 dark:text-slate-400">
                            {opt.description}
                          </span>
                        ) : null}
                      </div>
                      <Check
                        className={cn(
                          "ml-auto shrink-0 text-brand",
                          isSelected ? "opacity-100" : "opacity-0"
                        )}
                        aria-hidden="true"
                      />
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
