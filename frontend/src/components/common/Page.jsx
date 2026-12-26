import { cn } from '@/lib/utils';

export default function Page({ className, children }) {
  return <div className={cn('mx-auto w-full max-w-6xl px-4 py-10 sm:px-6 sm:py-14', className)}>{children}</div>;
}
