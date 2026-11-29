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
        "z-[60] max-w-xs whitespace-nowrap rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1 text-xs font-semibold text-slate-900 dark:text-white shadow-xl select-none",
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

export {
  SimpleTooltip,
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
};
