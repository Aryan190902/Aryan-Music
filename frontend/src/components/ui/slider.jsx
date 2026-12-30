import { Slider as SliderPrimitive } from 'radix-ui';

import { cn } from '@/lib/utils';

/** One-thumb slider. `thumbLabel` names it for screen readers. */
function Slider({ className, trackClassName, thumbLabel, ...props }) {
  return (
    <SliderPrimitive.Root
      data-slot="slider"
      className={cn('relative flex h-5 w-full touch-none items-center select-none data-[disabled]:opacity-50', className)}
      {...props}
    >
      <SliderPrimitive.Track className={cn('relative h-1.5 grow overflow-hidden rounded-full bg-muted', trackClassName)}>
        <SliderPrimitive.Range className="absolute h-full bg-primary" />
      </SliderPrimitive.Track>
      <SliderPrimitive.Thumb
        aria-label={thumbLabel}
        className="block size-4 cursor-pointer rounded-full border-2 border-primary bg-card shadow-sm outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50"
      />
    </SliderPrimitive.Root>
  );
}

export { Slider };
