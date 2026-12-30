import { cn } from '@/lib/utils';

/** A small on/off button. */
export default function Chip({ pressed, className, ...props }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      className={cn(
        'cursor-pointer rounded-full border border-input px-3 py-1.5 text-sm capitalize transition-colors disabled:cursor-default disabled:opacity-50',
        pressed ? 'border-primary bg-primary text-primary-foreground' : 'bg-card hover:bg-muted',
        className
      )}
      {...props}
    />
  );
}
