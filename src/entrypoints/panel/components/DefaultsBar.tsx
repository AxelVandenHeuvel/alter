import { useLayoutEffect, useRef, useState } from 'react';

/**
 * The user's defaults as one row of chips above the message box, so they stay a click away
 * after a conversation starts. The row scrolls sideways when they don't fit, and fades at
 * whichever edge has more to show.
 */
export function DefaultsBar({ defaults, disabled, onPick }: { defaults: string[]; disabled: boolean; onPick: (text: string) => void }) {
  const row = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState({ before: false, after: false });

  useLayoutEffect(() => {
    const el = row.current;
    if (!el) return;
    const measure = () => {
      const before = el.scrollLeft > 1;
      const after = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setMore((current) => (current.before === before && current.after === after ? current : { before, after }));
    };
    measure();
    el.addEventListener('scroll', measure, { passive: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => {
      el.removeEventListener('scroll', measure);
      observer.disconnect();
    };
  }, [defaults]);

  return (
    <div
      ref={row}
      className={`defaults-bar ${more.before ? 'defaults-bar--before' : ''} ${more.after ? 'defaults-bar--after' : ''}`}
      role="group"
      aria-label="Your defaults"
      data-testid="defaults-bar"
    >
      {defaults.map((text) => (
        <button key={text} className="default-chip" type="button" disabled={disabled} onClick={() => onPick(text)} title={text}>
          {text}
        </button>
      ))}
    </div>
  );
}
