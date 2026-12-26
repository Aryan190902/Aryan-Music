import { cn } from '@/lib/utils';

function Input({ className, type, ...props }) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        'h-11 w-full min-w-0 rounded-xl border border-input bg-card px-3.5 text-base outline-none transition-shadow placeholder:text-muted-foreground/70 focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/30 disabled:opacity-50 md:text-sm',
        'file:mr-3 file:h-7 file:cursor-pointer file:rounded-full file:border-0 file:bg-muted file:px-3 file:text-xs file:font-semibold file:text-foreground [&[type=file]]:py-2',
        className
      )}
      {...props}
    />
  );
}

export { Input };
