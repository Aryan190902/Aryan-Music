import { Tooltip as TooltipPrimitive } from 'radix-ui';

const TooltipProvider = TooltipPrimitive.Provider;

/** A short label that appears over `children` on hover or focus. */
function Hint({ label, shortcut, children }) {
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-50 rounded-lg bg-foreground px-2.5 py-1 text-xs font-medium text-background shadow-md"
        >
          {label}
          {shortcut && <span className="ml-2 opacity-60">{shortcut}</span>}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export { Hint, TooltipProvider };
