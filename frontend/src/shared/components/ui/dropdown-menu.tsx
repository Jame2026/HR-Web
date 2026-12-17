import * as React from "react";
import * as DropdownMenuPrimitive from "@radix-ui/react-dropdown-menu";
import { cn } from "@/lib/utils";
import { FluentIcon } from './fluent-icon';

type DropdownMenuContextValue = {
  close: () => void;
};

const DropdownMenuContext = React.createContext<DropdownMenuContextValue | null>(null);

/**
 * Standalone dropdowns must not behave like modal dialogs: modal Radix roots
 * block outside pointer events, lock scrolling, and restore focus to the old
 * trigger, which swallows the first click on an adjacent independent menu.
 * The wrapper keeps Radix fully controllable so descendants can close it and
 * move focus deliberately after Tab.
 */
const DropdownMenu = ({
  modal = false,
  open: openProp,
  defaultOpen,
  onOpenChange,
  ...props
}: React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Root>) => {
  const isControlled = openProp !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen ?? false);
  const open = isControlled ? openProp : uncontrolledOpen;

  const handleOpenChange = React.useCallback((nextOpen: boolean) => {
    if (!isControlled) setUncontrolledOpen(nextOpen);
    onOpenChange?.(nextOpen);
  }, [isControlled, onOpenChange]);

  const close = React.useCallback(() => handleOpenChange(false), [handleOpenChange]);
  const contextValue = React.useMemo(() => ({ close }), [close]);

  return (
    <DropdownMenuContext.Provider value={contextValue}>
      <DropdownMenuPrimitive.Root modal={modal} open={open} onOpenChange={handleOpenChange} {...props} />
    </DropdownMenuContext.Provider>
  );
};
DropdownMenu.displayName = "DropdownMenu";

const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
const DropdownMenuGroup = DropdownMenuPrimitive.Group;
const DropdownMenuPortal = DropdownMenuPrimitive.Portal;
const DropdownMenuRadioGroup = DropdownMenuPrimitive.RadioGroup;

const DropdownMenuRadioItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.RadioItem>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.RadioItem>
>(({ className, children, ...props }, ref) => (
  <DropdownMenuPrimitive.RadioItem ref={ref}
    className={cn('relative flex min-h-11 cursor-pointer select-none items-center rounded-md py-2 pl-3 pr-9 text-nav-menu-item outline-none focus:bg-accent focus:text-accent-foreground data-[state=checked]:bg-primary/5 data-[disabled]:pointer-events-none data-[disabled]:opacity-50', className)} {...props}>
    {children}
    <DropdownMenuPrimitive.ItemIndicator className="absolute right-3 flex items-center text-primary">
      <FluentIcon name="checkmark" className="size-4" />
    </DropdownMenuPrimitive.ItemIndicator>
  </DropdownMenuPrimitive.RadioItem>
));
DropdownMenuRadioItem.displayName = DropdownMenuPrimitive.RadioItem.displayName;

const TABBABLE_SELECTOR = 'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex]:not([tabindex="-1"])';

function isVisibleTabbable(element: HTMLElement, content: HTMLElement) {
  if (content.contains(element)) return false;
  if (element.hasAttribute('hidden') || element.getAttribute('aria-hidden') === 'true') return false;
  const style = element.ownerDocument.defaultView?.getComputedStyle(element);
  if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
  return element.getClientRects().length > 0;
}

function focusAdjacentTabbable(trigger: HTMLElement, content: HTMLElement, backwards: boolean) {
  const candidates = Array.from(content.ownerDocument.querySelectorAll<HTMLElement>(TABBABLE_SELECTOR))
    .filter((element) => isVisibleTabbable(element, content));
  const index = candidates.indexOf(trigger);

  let target: HTMLElement | undefined;
  if (index >= 0) {
    target = candidates[index + (backwards ? -1 : 1)];
  } else {
    const position = backwards ? Node.DOCUMENT_POSITION_PRECEDING : Node.DOCUMENT_POSITION_FOLLOWING;
    const relatives = candidates.filter((element) => (trigger.compareDocumentPosition(element) & position) !== 0);
    target = backwards ? relatives[relatives.length - 1] : relatives[0];
  }

  (target ?? trigger).focus({ preventScroll: true });
}

const DropdownMenuContent = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Content>
>(({ className, sideOffset = 4, collisionPadding = 8, onKeyDown, ...props }, ref) => {
  const menuContext = React.useContext(DropdownMenuContext);

  const handleKeyDown = React.useCallback((event: React.KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;

    // Radix prevents the default Tab action inside a menu, which traps focus.
    // Standalone menus must let Tab leave, so consume it before Radix does.
    if (event.key !== "Tab" || event.altKey || event.ctrlKey || event.metaKey || !menuContext) return;

    event.preventDefault();
    const content = event.currentTarget;
    const triggerId = content.getAttribute("aria-labelledby")?.split(/\s+/)[0] ?? null;
    const trigger = triggerId ? content.ownerDocument.getElementById(triggerId) : null;
    const backwards = event.shiftKey;
    const view = content.ownerDocument.defaultView;

    menuContext.close();
    view?.requestAnimationFrame(() => {
      if (trigger instanceof HTMLElement) focusAdjacentTabbable(trigger, content, backwards);
    });
  }, [menuContext, onKeyDown]);

  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-motion="none"
        ref={ref}
        sideOffset={sideOffset}
        collisionPadding={collisionPadding}
        onKeyDown={handleKeyDown}
        className={cn(
          "z-50 min-w-[10rem] overflow-hidden rounded-sm border border-border bg-popover p-1 font-sans text-popover-foreground shadow-md",
          className
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
});
DropdownMenuContent.displayName = DropdownMenuPrimitive.Content.displayName;

const DropdownMenuItem = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Item>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Item> & { inset?: boolean }
>(({ className, inset, ...props }, ref) => (
  <DropdownMenuPrimitive.Item
    ref={ref}
    className={cn(
      "relative flex cursor-pointer select-none items-center gap-2 rounded-sm px-2.5 py-2 text-nav-menu-item outline-none transition-colors focus:bg-accent focus:text-accent-foreground data-[disabled]:pointer-events-none data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
      inset && "pl-8",
      className
    )}
    {...props}
  />
));
DropdownMenuItem.displayName = DropdownMenuPrimitive.Item.displayName;

const DropdownMenuLabel = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Label>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Label> & { inset?: boolean }
>(({ className, inset, ...props }, ref) => (
  <DropdownMenuPrimitive.Label
    ref={ref}
    className={cn("px-2.5 py-2 text-nav-group-label text-muted-foreground", inset && "pl-8", className)}
    {...props}
  />
));
DropdownMenuLabel.displayName = DropdownMenuPrimitive.Label.displayName;

const DropdownMenuSeparator = React.forwardRef<
  React.ElementRef<typeof DropdownMenuPrimitive.Separator>,
  React.ComponentPropsWithoutRef<typeof DropdownMenuPrimitive.Separator>
>(({ className, ...props }, ref) => (
  <DropdownMenuPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-border", className)}
    {...props}
  />
));
DropdownMenuSeparator.displayName = DropdownMenuPrimitive.Separator.displayName;

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuGroup,
  DropdownMenuPortal,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
};
