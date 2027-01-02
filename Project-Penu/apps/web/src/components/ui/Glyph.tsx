import { glyphFor } from '@temo/shared';
import { createElement } from 'react';

/** Line icon for a catalogue icon key. Sized to the surrounding text unless a size is given. */
export function Glyph({ name, size = '1.15em', className }: { name: string; size?: number | string; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 align-[-0.18em] ${className ?? ''}`} aria-hidden>
      {glyphFor(name).map(([tag, attrs], i) => createElement(tag, { key: i, ...attrs }))}
    </svg>
  );
}
