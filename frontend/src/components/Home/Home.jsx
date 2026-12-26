import { Clock } from 'lucide-react';
import { Link } from 'react-router-dom';

import Instrument from '@/components/Instruments/Instrument';
import Video from '@/components/Video/Video';
import { Button } from '@/components/ui/button';
import { SITE, TIMINGS } from '@/lib/site';

export default function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-stage text-white">
        <img src="/assets/background-image.jpg" alt="" className="absolute inset-0 -z-10 size-full object-cover opacity-45" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-r from-stage via-stage/70 to-stage/20" />
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 py-16 sm:px-6 sm:py-24 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <p className="text-xs font-bold tracking-[0.28em] text-[#ff8b8f] uppercase">{SITE.tagline}</p>
            <h1 className="mt-4 text-5xl leading-[1.05] font-semibold tracking-tight sm:text-7xl">
              Aryan <span className="block italic">Music Academy</span>
            </h1>
            <p className="mt-6 max-w-lg text-lg leading-relaxed text-white/80">
              Embark on a musical adventure with Aryan Music Academy. Learn, grow, and inspire.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <a href="#contact">Contact us</a>
              </Button>
              <Button asChild size="lg" variant="stage">
                <a href="#courses">See our courses</a>
              </Button>
            </div>
            <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-3 border-t border-white/15 pt-6 text-sm">
              <p className="flex items-center gap-2 font-semibold">
                <Clock className="size-4 text-[#ff8b8f]" /> Monday to Friday
              </p>
              {TIMINGS.map(({ label, hours }) => (
                <p key={label} className="text-white/75">
                  {label}: <span className="text-white">{hours}</span>
                </p>
              ))}
            </div>
          </div>
          <img
            src="/assets/aeDilGuitar.jpg"
            alt="Playing acoustic guitar at the academy"
            className="mx-auto aspect-[4/3] w-full max-w-md rounded-3xl object-cover shadow-2xl ring-1 ring-white/20 lg:aspect-[4/5]"
          />
        </div>
      </section>

      <Instrument />
      <Video />

      <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-primary px-6 py-10 text-primary-foreground sm:px-12 md:flex-row md:items-center">
          <div>
            <h2 className="text-3xl font-semibold">Ready to start learning?</h2>
            <p className="mt-2 text-primary-foreground/80">Message us about classes, or browse instruments in our shop.</p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button asChild size="lg" variant="secondary">
              <a href={SITE.whatsapp} target="_blank" rel="noopener noreferrer">
                Message on WhatsApp
              </a>
            </Button>
            <Button asChild size="lg" variant="stage">
              <Link to="/shop">Visit the shop</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}
