import { useEffect, useId, useState } from 'react';

import type { WelcomeLines } from '../../domain/welcome';
import { SealMark } from './SealMark';
import { SigilIcon } from './SigilIcon';

/**
 * The six faction openings (Dan, 2 Dec 2026), one to go with each faction interface — though
 * any of them can open any interface.
 *
 * Same rules as the three in `Welcome.tsx`: tokens only (§9), the overlay is `aria-hidden` and
 * the provider announces the lines once, and the motion is CSS (`styles/welcome-factions.css`)
 * while the timers in `hooks/useWelcome.tsx` decide when it moves on. Every one of them says
 * "Viewing as" in so many words (§4a) — the console checks a clearance, but the line under it
 * is still the view filter, never a login.
 */

interface OpeningProps {
  readonly lines: WelcomeLines;
}

function Lines({ lines, className = '' }: OpeningProps & { readonly className?: string }) {
  return (
    <>
      <p className={`welcome-in welcome-4 mt-3 text-base text-ash-100 ${className}`}>{lines.greeting}</p>
      <p className={`welcome-in welcome-5 mt-0.5 text-sm text-ash-400 ${className}`}>{lines.viewing}</p>
    </>
  );
}

/** Sorcerers. A curtain of black pours down over the window, drips along its edge, then drains. */
export function Tobari({ lines }: OpeningProps) {
  const id = useId();
  return (
    <>
      <div className="wt-sheet absolute inset-x-0 top-0 h-full bg-void-950">
        <svg aria-hidden className="absolute left-0 top-full block h-10 w-full text-void-950">
          <defs>
            <pattern id={id} width="60" height="40" patternUnits="userSpaceOnUse">
              <path
                fill="currentColor"
                d="M0 0H60V8Q52 8 50 12Q49 30 46 30Q43 30 42 12Q40 8 30 9Q22 10 20 14Q19 19 17 19Q15 19 14 14Q12 9 0 8Z"
              />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill={`url(#${id})`} />
        </svg>
      </div>
      <div className="welcome-content relative flex flex-col items-center text-center">
        <SealMark className="welcome-stamp h-28 w-auto -rotate-2 text-blood-500" />
        <p className="welcome-in welcome-2 mt-5 font-display text-4xl text-ash-100">The Next Generation</p>
        <Lines lines={lines} />
      </div>
    </>
  );
}

/** Curse Users. Terms on paper, a red thumbprint for a signature, and then the paper burns. */
export function Vow({ lines }: OpeningProps) {
  return (
    <>
      <div className="welcome-backdrop absolute inset-0 bg-void-950" />
      <div className="wv-paper welcome-in relative w-[min(30rem,90vw)] bg-ash-100 px-9 pb-8 pt-7 text-void-950">
        <p className="text-xs italic">Terms of a binding vow</p>
        <p className="welcome-in welcome-2 mt-2 font-display text-3xl">The Next Generation</p>
        <div aria-hidden className="welcome-stroke welcome-3 mt-3 h-px w-full bg-void-950/40" />
        <p className="welcome-in welcome-4 mt-4 text-base">{lines.greeting}</p>
        <p className="welcome-in welcome-5 mt-0.5 text-sm">{lines.viewing}</p>
        <div className="mt-6 flex items-end justify-between">
          <span className="text-xs italic">Witnessed, and kept off the books.</span>
          <svg viewBox="0 0 40 48" aria-hidden className="wv-print h-14 w-auto text-blood-500">
            {[18, 14.5, 11, 7.5, 4].map((r, index) => (
              <ellipse
                key={r}
                cx="20"
                cy="24"
                rx={r}
                ry={r * 1.25}
                fill={index === 0 ? 'currentColor' : 'none'}
                fillOpacity={index === 0 ? 0.25 : undefined}
                stroke="currentColor"
                strokeWidth="1.6"
                strokeDasharray={index % 2 ? '5 2' : '9 3'}
                transform={`rotate(${index * 9 - 12} 20 24)`}
              />
            ))}
          </svg>
        </div>
      </div>
    </>
  );
}

/** Curses. A shut eye opens and looks about; then the dark parts like eyelids. */
export function Eye({ lines }: OpeningProps) {
  const id = useId();
  const almond = 'M8 50Q100-14 192 50Q100 114 8 50Z';
  return (
    <>
      {/* Each lid is the full height, so where their curves leave the sides they still overlap:
          a shorter lid let the app show through at the left and right edges. */}
      <div className="we-lid-top absolute inset-x-0 top-0 h-full rounded-b-[50%] bg-void-950" />
      <div className="we-lid-bottom absolute inset-x-0 bottom-0 h-full rounded-t-[50%] bg-void-950" />
      <div className="welcome-content relative flex flex-col items-center text-center">
        <svg viewBox="0 0 200 100" aria-hidden className="we-eye h-32 w-auto">
          <defs>
            <clipPath id={id}>
              <path d={almond} />
            </clipPath>
          </defs>
          <path d={almond} className="fill-void-800" />
          <g clipPath={`url(#${id})`}>
            <g className="we-iris">
              <circle cx="100" cy="50" r="30" className="fill-cursed-500" />
              <ellipse cx="100" cy="50" rx="5" ry="24" className="fill-void-950" />
            </g>
          </g>
          <path d={almond} fill="none" strokeWidth="3" className="stroke-ash-100" />
        </svg>
        <p className="welcome-in welcome-3 mt-6 font-display text-4xl text-ash-100">The Next Generation</p>
        <Lines lines={lines} />
      </div>
    </>
  );
}

/** UN-PACT. The crest, a check that fills, and two blast doors sliding apart. */
export function Clearance({ lines }: OpeningProps) {
  return (
    <>
      <div className="wc-door-left up-grid absolute inset-y-0 left-0 w-1/2 border-r-2 border-cursed-500 bg-void-900" />
      <div className="wc-door-right up-grid absolute inset-y-0 right-0 w-1/2 border-l-2 border-cursed-500 bg-void-900" />
      <div className="welcome-content relative flex w-[min(28rem,90vw)] flex-col items-center border border-void-600 bg-void-950 px-8 py-7 text-center">
        <span aria-hidden className="up-crest welcome-stamp h-20 w-20" />
        <p className="welcome-in welcome-2 mt-4 font-mono text-sm uppercase tracking-[0.3em] text-ash-100">
          UN-PACT
        </p>
        <p className="welcome-in welcome-2 mt-1 text-xs text-ash-500">The Next Generation command console</p>
        <div aria-hidden className="mt-5 h-1.5 w-full bg-void-800">
          <div className="wc-fill h-full bg-cursed-500" />
        </div>
        <p className="welcome-in welcome-3 mt-1.5 self-start font-mono text-xs text-ash-500">Checking rank</p>
        <Lines lines={lines} />
      </div>
    </>
  );
}

const GLYPHS = 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789#$%&@<>/\\';

/**
 * `text`, resolving left to right out of noise over `ms`. Under reduced motion it is simply
 * the text — a flicker of random letters is motion however it is drawn.
 */
function useScramble(text: string, ms: number, delay: number): string {
  const still = typeof document !== 'undefined' && document.documentElement.dataset['reducedMotion'] === 'true';
  const [shown, setShown] = useState(() => (still ? text : text.replace(/\S/g, '·')));

  useEffect(() => {
    if (still) return;
    const start = performance.now() + delay;
    const timer = window.setInterval(() => {
      const t = Math.min(1, Math.max(0, (performance.now() - start) / ms));
      const settled = Math.floor(t * text.length);
      setShown(
        Array.from(text, (ch, i) =>
          i < settled || ch === ' ' ? ch : (GLYPHS[Math.floor(Math.random() * GLYPHS.length)] ?? ch),
        ).join(''),
      );
      if (t >= 1) window.clearInterval(timer);
    }, 45);
    return () => window.clearInterval(timer);
  }, [text, ms, delay, still]);

  return shown;
}

/** Deltaforce. The title resolves out of scrambled glyphs; then the screen goes off like a CRT. */
export function Decrypt({ lines }: OpeningProps) {
  const title = useScramble('THE NEXT GENERATION', 900, 250);
  return (
    <div className="wd-screen df-scan absolute inset-0 flex items-center justify-center bg-void-950 p-8">
      <div className="welcome-content flex flex-col items-center text-center font-mono">
        <SigilIcon rank="vessel" size={96} className="welcome-stamp text-cursed-400" />
        <p className="mt-5 text-3xl tracking-[0.2em] text-ash-100">{title}</p>
        <p className="welcome-in welcome-3 mt-3 text-xs text-ash-500">&gt; channel open, index decrypted</p>
        <Lines lines={lines} className="font-mono" />
      </div>
    </div>
  );
}

/** Neutral. One rule drawn across, the welcome either side of it, and a clean wipe away. */
export function Part({ lines }: OpeningProps) {
  return (
    <div className="wp-cover absolute inset-0 flex items-center justify-center bg-void-900 p-8">
      <div className="welcome-content w-[min(36rem,90vw)]">
        <p className="welcome-in welcome-2 text-3xl font-semibold text-ash-100">The Next Generation</p>
        <div aria-hidden className="welcome-stroke welcome-3 my-4 h-px w-full bg-ash-400" />
        <p className="welcome-in welcome-4 text-base text-ash-100">{lines.greeting}</p>
        <p className="welcome-in welcome-5 mt-0.5 text-sm text-ash-400">{lines.viewing}</p>
      </div>
    </div>
  );
}
