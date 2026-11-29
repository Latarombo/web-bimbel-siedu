"use client";

import * as React from "react";
import { Tooltip as TooltipPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { NativeDialogContext } from "@/components/common/native-dialog";

function TooltipProvider({
  delayDuration = 200,
  skipDelayDuration = 100,
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Provider>) {
  return (
    <TooltipPrimitive.Provider
      data-slot="tooltip-provider"
      delayDuration={delayDuration}
      skipDelayDuration={skipDelayDuration}
      {...props}
    />
  );
}

function Tooltip({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Root>) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}

function TooltipTrigger({
  ...props
}: React.ComponentProps<typeof TooltipPrimitive.Trigger>) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}

export interface TooltipContentProps
  extends React.ComponentProps<typeof TooltipPrimitive.Content> {
  portal?: boolean;
  container?: Element | DocumentFragment | null;
}

function TooltipContent({
  className,
  sideOffset = 8,
  portal,
  container,
  ...props
}: TooltipContentProps) {
  // Jangan portal keluar saat di dalam NativeDialog (<dialog showModal()> top-layer)
  const isInsideDialog =
    React.useContext(NativeDialogContext)?.inNativeDialog ?? false;
  const shouldPortal = portal ?? !isInsideDialog;

  const content = (
    <TooltipPrimitive.Content
      data-slot="tooltip-content"
      sideOffset={sideOffset}
      className={cn(
        "z-[60] w-max max-w-xs sm:max-w-sm whitespace-normal break-words rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-900 dark:text-white shadow-xl select-none",
        "animate-in fade-in-0 zoom-in-95 duration-150",
        "data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95",
        "data-[side=bottom]:slide-in-from-top-1 data-[side=left]:slide-in-from-right-1 data-[side=right]:slide-in-from-left-1 data-[side=top]:slide-in-from-bottom-1",
        className
      )}
      {...props}
    />
  );

  if (!shouldPortal) {
    return content;
  }

  return (
    <TooltipPrimitive.Portal container={container}>
      {content}
    </TooltipPrimitive.Portal>
  );
}

/**
 * Wrapper praktis untuk tombol ikon / elemen ringkas agar konsisten memakai
 * Radix Tooltip bergaya floating pill tanpa memicu tooltip ganda browser (`title`).
 */
function SimpleTooltip({
  content,
  side = "top",
  align = "center",
  sideOffset = 8,
  disabled = false,
  className,
  children,
}: {
  content?: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  disabled?: boolean;
  className?: string;
  children: React.ReactElement;
}) {
  if (disabled || content === undefined || content === null || content === "") {
    return children;
  }

  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        sideOffset={sideOffset}
        className={className}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Membungkus elemen yang memiliki teks terpotong (`truncate`) dan hanya membuka
 * Radix Tooltip saat elemen target benar-benar overflow (`...`) ketika di-hover/fokus.
 */
function OverflowTooltip({
  content,
  side = "top",
  align = "start",
  sideOffset = 6,
  className,
  wrapperClassName,
  children,
}: {
  content?: React.ReactNode;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
  sideOffset?: number;
  className?: string;
  wrapperClassName?: string;
  children: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const triggerRef = React.useRef<HTMLSpanElement>(null);

  if (content === undefined || content === null || content === "") {
    return <>{children}</>;
  }

  const handleOpenChange = (next: boolean) => {
    if (!next) {
      setOpen(false);
      return;
    }
    const root = triggerRef.current;
    if (!root) return;
    const target = root.matches("[data-truncate]")
      ? root
      : root.querySelector<HTMLElement>("[data-truncate]") ?? root;
    const overflows =
      target.scrollWidth > target.clientWidth + 1 ||
      target.scrollHeight > target.clientHeight + 1;
    if (overflows) {
      setOpen(true);
    }
  };

  return (
    <Tooltip open={open} onOpenChange={handleOpenChange}>
      <TooltipTrigger asChild>
        <span
          ref={triggerRef}
          className={cn("block min-w-0 max-w-full", wrapperClassName)}
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        sideOffset={sideOffset}
        className={cn("font-normal leading-snug select-text", className)}
      >
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

/**
 * Sel teks 1-baris dengan batas lebar (`maxWidthClass`) + ellipsis (`...`) dan
 * tooltip otomatis ketika teks terpotong.
 */
function TruncatedText({
  text,
  fallback = "—",
  tooltip,
  maxWidthClass = "max-w-[220px]",
  className,
  side = "top",
  align = "start",
}: {
  text?: string | null;
  fallback?: string;
  tooltip?: React.ReactNode;
  maxWidthClass?: string;
  className?: string;
  side?: "top" | "right" | "bottom" | "left";
  align?: "start" | "center" | "end";
}) {
  const clean = typeof text === "string" ? text.trim() : "";
  const display = clean || fallback;
  const resolvedTooltip = clean ? (tooltip ?? clean) : undefined;

  return (
    <OverflowTooltip
      content={resolvedTooltip}
      side={side}
      align={align}
      wrapperClassName={maxWidthClass}
    >
      <span data-truncate className={cn("block truncate", className)}>
        {display}
      </span>
    </OverflowTooltip>
  );
}

export {
  OverflowTooltip,
  SimpleTooltip,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
  TruncatedText,
};
