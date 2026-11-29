"use client";

import * as React from "react";
import { Popover as PopoverPrimitive } from "radix-ui";
import { cn } from "@/lib/utils";
import { NativeDialogContext } from "@/components/common/native-dialog";

function Popover({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Root>) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}

function PopoverTrigger({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Trigger>) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

function PopoverAnchor({
  ...props
}: React.ComponentProps<typeof PopoverPrimitive.Anchor>) {
  return <PopoverPrimitive.Anchor data-slot="popover-anchor" {...props} />;
}

export interface PopoverContentProps
  extends React.ComponentProps<typeof PopoverPrimitive.Content> {
  portal?: boolean;
  container?: Element | DocumentFragment | null;
}

function PopoverContent({
  className,
  align = "start",
  sideOffset = 6,
  portal,
  container,
  ...props
}: PopoverContentProps) {
  // Jangan portal keluar saat di dalam NativeDialog (<dialog showModal()> top-layer)
  const isInsideDialog =
    React.useContext(NativeDialogContext)?.inNativeDialog ?? false;
  const shouldPortal = portal ?? !isInsideDialog;

  const content = (
    <PopoverPrimitive.Content
      data-slot="popover-content"
      data-lenis-prevent
      align={align}
      sideOffset={sideOffset}
      className={cn(
        "z-50 w-72 origin-(--radix-popover-content-transform-origin) rounded-xl border border-slate-200 dark:border-slate-800 bg-popover p-0 text-popover-foreground shadow-xl outline-hidden duration-150",
        "data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  );

  if (!shouldPortal) {
    return content;
  }

  return (
    <PopoverPrimitive.Portal container={container}>
      {content}
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverAnchor, PopoverContent, PopoverTrigger };
