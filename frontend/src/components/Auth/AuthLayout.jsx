import { SITE } from '@/lib/site';

export default function AuthLayout({ title, description, children }) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 sm:py-16">
      <div className="grid overflow-hidden rounded-3xl border bg-card shadow-lg md:grid-cols-2">
        <div className="relative hidden bg-stage md:block">
          <img src="/assets/mic.jpg" alt="" className="absolute inset-0 size-full object-cover opacity-70" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
          <div className="absolute bottom-0 p-8 text-white">
            <p className="text-xs font-bold tracking-[0.28em] uppercase">{SITE.tagline}</p>
            <p className="mt-3 font-display text-3xl font-semibold">{SITE.name}</p>
          </div>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="text-3xl font-semibold">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">{description}</p>
          <div className="mt-8">{children}</div>
        </div>
      </div>
    </div>
  );
}
