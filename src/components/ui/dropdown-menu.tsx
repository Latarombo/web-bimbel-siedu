"use client";

import * as React from "react";
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { NativeDialogContext } from "@/components/common/native-dialog";

const DropdownMenu = DropdownMenuPrimitive.Root;
const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
const DropdownMenuGroup = DropdownMenuPrimitive.Group;
const DropdownMenuPortal = DropdownMenuPrimitive.Portal;
const DropdownMenuSub = DropdownMenuPrimitive.Sub;

function DropdownMenuRadioGroup(
  props: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>
) {
  return <DropdownMenuPrimitive.RadioGroup data-lenis-prevent {...props} />;
}

function DropdownMenuSubTrigger({
  className,
  inset,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubTrigger> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.SubTrigger
      data-slot="dropdown-menu-sub-trigger"
      className={cn(
        "flex cursor-default select-none items-center rounded-xl px-3 py-2 text-sm outline-none focus:bg-slate-50 dark:focus:bg-slate-900/40 data-[state=open]:bg-slate-50",
        inset && "pl-8",
        className
      )}
      {...props}
    >
      {children}
      <ChevronRight className="ml-auto size-4 text-slate-400 dark:text-slate-500" />
    </DropdownMenuPrimitive.SubTrigger>
  );
}

function DropdownMenuSubContent({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.SubContent>) {
  return (
    <DropdownMenuPrimitive.SubContent
      data-slot="dropdown-menu-sub-content"
      data-lenis-prevent
      className={cn(
        "z-50 min-w-[8rem] max-h-[var(--radix-dropdown-menu-content-available-height,calc(100dvh-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-white dark:bg-slate-900 p-1.5 text-slate-800 dark:text-slate-200 shadow-xl ring-1 ring-slate-900/5 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  );
}

export interface DropdownMenuContentProps
  extends React.ComponentProps<typeof DropdownMenuPrimitive.Content> {
  portal?: boolean;
  container?: Element | DocumentFragment | null;
}

function DropdownMenuContent({
  className,
  sideOffset = 6,
  portal,
  container,
  ...props
}: DropdownMenuContentProps) {
  // If explicitly specified, use portal prop.
  // Otherwise default to true unless inside a NativeDialog (which uses HTML5 Top Layer showModal)
  const isInsideDialog = React.useContext(NativeDialogContext)?.inNativeDialog ?? false;
  const shouldPortal = portal ?? !isInsideDialog;

  const content = (
    <DropdownMenuPrimitive.Content
      data-slot="dropdown-menu-content"
      data-lenis-prevent
      sideOffset={sideOffset}
      className={cn(
        "z-50 min-w-[11rem] max-h-[var(--radix-dropdown-menu-content-available-height,calc(100dvh-2rem))] overflow-y-auto overscroll-contain rounded-2xl border border-slate-100 dark:border-slate-800/70 bg-white dark:bg-slate-900 p-1.5 text-slate-800 dark:text-slate-200 shadow-xl ring-1 ring-slate-900/5 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2 data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        className
      )}
      {...props}
    />
  );

  if (!shouldPortal) {
    return content;
  }

  return (
    <DropdownMenuPrimitive.Portal container={container}>
      {content}
    </DropdownMenuPrimitive.Portal>
  );
}

function DropdownMenuItem({
  className,
  inset,
  active,
  children,
  asChild,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item> & {
  inset?: boolean;
  active?: boolean;
}) {
  if (asChild) {
    return (
      <DropdownMenuPrimitive.Item
        data-slot="dropdown-menu-item"
        asChild
        className={cn(
          "relative flex cursor-pointer select-none items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-medium outline-none transition-colors",
          active
            ? "bg-blue-50/90 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold"
            : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-slate-900 dark:hover:text-slate-100 focus:bg-slate-50 dark:focus:bg-slate-900/40 focus:text-slate-900 dark:focus:text-slate-100",
          inset && "pl-8",
          props.disabled && "pointer-events-none opacity-50",
          className
        )}
        {...props}
      >
        {children}
      </DropdownMenuPrimitive.Item>
    );
  }

  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "relative flex cursor-pointer select-none items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-medium outline-none transition-colors",
        active
          ? "bg-blue-50/90 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold"
          : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/40 hover:text-slate-900 dark:hover:text-slate-100 focus:bg-slate-50 dark:focus:bg-slate-900/40 focus:text-slate-900 dark:focus:text-slate-100",
        inset && "pl-8",
        props.disabled && "pointer-events-none opacity-50",
        className
      )}
      {...props}
    >
      {children}
      {active ? <Check className="size-4 shrink-0 stroke-[2.5] text-blue-600 dark:text-blue-400 ml-2" /> : null}
    </DropdownMenuPrimitive.Item>
  );
}

function DropdownMenuCheckboxItem({
  className,
  children,
  checked,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.CheckboxItem>) {
  return (
    <DropdownMenuPrimitive.CheckboxItem
      data-slot="dropdown-menu-checkbox-item"
      className={cn(
        "relative flex cursor-pointer select-none items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium outline-none transition-colors",
        checked
          ? "bg-blue-50/90 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 font-semibold"
          : "text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/40 focus:bg-slate-50 dark:focus:bg-slate-900/40",
        props.disabled && "pointer-events-none opacity-50",
        className
      )}
      checked={checked}
      {...props}
    >
      <span>{children}</span>
      <DropdownMenuPrimitive.ItemIndicator>
        <Check className="size-4 shrink-0 stroke-[2.5] text-blue-600 dark:text-blue-400 ml-2" />
      </DropdownMenuPrimitive.ItemIndicator>
    </DropdownMenuPrimitive.CheckboxItem>
  );
}

function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "relative flex cursor-pointer select-none items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium outline-none transition-colors data-[state=checked]:bg-blue-50/90 data-[state=checked]:text-blue-600 data-[state=checked]:font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900/40 focus:bg-slate-50 dark:focus:bg-slate-900/40",
        props.disabled && "pointer-events-none opacity-50",
        className
      )}
      {...props}
    >
      <div className="flex-1 min-w-0 truncate">{children}</div>
      <DropdownMenuPrimitive.ItemIndicator>
        <Check className="size-4 shrink-0 stroke-[2.5] text-blue-600 dark:text-blue-400 ml-2" />
      </DropdownMenuPrimitive.ItemIndicator>
    </DropdownMenuPrimitive.RadioItem>
  );
}

function DropdownMenuLabel({
  className,
  inset,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Label> & {
  inset?: boolean;
}) {
  return (
    <DropdownMenuPrimitive.Label
      data-slot="dropdown-menu-label"
      className={cn(
        "px-3.5 py-1.5 text-xs font-semibold text-slate-500 dark:text-slate-400",
        inset && "pl-8",
        className
      )}
      {...props}
    />
  );
}

function DropdownMenuSeparator({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return (
    <DropdownMenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("my-1 h-px bg-slate-100 dark:bg-slate-800/60", className)}
      {...props}
    />
  );
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuCheckboxItem,
  DropdownMenuRadioItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuRadioGroup,
};
