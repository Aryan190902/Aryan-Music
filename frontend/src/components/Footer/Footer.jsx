import { Mail } from 'lucide-react';
import { FaInstagram, FaWhatsapp, FaYoutube } from 'react-icons/fa';

import { SITE, TIMINGS } from '@/lib/site';

const SOCIALS = [
  [SITE.whatsapp, 'WhatsApp', FaWhatsapp],
  [SITE.instagram, 'Instagram', FaInstagram],
  [SITE.youtube, 'YouTube', FaYoutube],
];

export default function Footer() {
  return (
    <footer id="contact" className="scroll-mt-18 bg-stage text-white">
      <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr]">
        <div>
          <img src="/assets/logo2-removed.png" alt={SITE.name} className="h-24 w-auto" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/65">
            Aryan Music Academy is dedicated to nurturing musical talent. We offer expert instruction in Guitar, Drums, Piano, Octapad, Singing
            and much more. Join us to explore the world of music.
          </p>
        </div>

        <div>
          <h2 className="text-lg font-semibold">Class timings</h2>
          <p className="mt-4 text-sm text-white/65">Monday to Friday</p>
          <dl className="mt-2 grid gap-1.5 text-sm">
            {TIMINGS.map(({ label, hours }) => (
              <div key={label} className="flex gap-3">
                <dt className="w-16 text-white/65">{label}</dt>
                <dd>{hours}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div>
          <h2 className="text-lg font-semibold">Contact us</h2>
          <div className="mt-4 flex gap-3">
            {SOCIALS.map(([href, label, Icon]) => (
              <a
                key={label}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={label}
                className="grid size-11 place-items-center rounded-full bg-white/10 text-xl transition-colors hover:bg-primary"
              >
                <Icon />
              </a>
            ))}
          </div>
          <a href={`mailto:${SITE.email}`} className="mt-5 flex items-start gap-2 text-sm break-all text-white/80 hover:text-white">
            <Mail className="mt-0.5 size-4 shrink-0" />
            {SITE.email}
          </a>
        </div>
      </div>
      <p className="border-t border-white/10 py-5 text-center text-xs text-white/50">
        © {new Date().getFullYear()} {SITE.name}. All rights reserved.
      </p>
    </footer>
  );
}
