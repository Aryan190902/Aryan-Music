import { COURSES } from '@/lib/site';
import { cn } from '@/lib/utils';

export default function Instrument() {
  return (
    <section id="courses" className="mx-auto max-w-6xl scroll-mt-18 px-4 pt-16 sm:px-6 sm:pt-20">
      <div className="text-center">
        <h2 className="text-4xl font-semibold tracking-tight">Courses</h2>
        <p className="mt-3 text-muted-foreground">Pick your instrument, or train your voice.</p>
      </div>
      <ul className="mt-10 flex flex-wrap justify-center gap-3 sm:gap-5">
        {COURSES.map(({ name, image, position }) => (
          <li
            key={name}
            className="group relative aspect-[4/5] w-[calc(50%-0.375rem)] overflow-hidden rounded-2xl bg-stage shadow-sm max-sm:last:aspect-[2/1] max-sm:last:w-full sm:w-[calc(33.333%-0.834rem)] lg:w-[calc(25%-0.9375rem)]"
          >
            <img src={image} alt="" loading="lazy" className={cn('size-full object-cover transition-transform duration-500 group-hover:scale-105', position)} />
            <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
            <h3 className="absolute bottom-0 p-4 text-xl font-semibold text-white sm:p-5 sm:text-2xl">{name}</h3>
          </li>
        ))}
      </ul>
    </section>
  );
}
