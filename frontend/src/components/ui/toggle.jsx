import { Toggle as TogglePrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

/** A button that stays pressed: `pressed` and `onPressedChange`. */
function Toggle({ className, ...props }) {
  return (
    <TogglePrimitive.Root
      data-slot="toggle"
      className={cn(
        'inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-input bg-card px-3.5 text-sm font-medium whitespace-nowrap transition-colors outline-none hover:bg-muted focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:pointer-events-none disabled:opacity-50 data-[state=on]:border-primary data-[state=on]:bg-primary data-[state=on]:text-primary-foreground [&_svg]:size-3.5 [&_svg]:shrink-0',
        className
      )}
      {...props}
    />
  );
}

export { Toggle };
