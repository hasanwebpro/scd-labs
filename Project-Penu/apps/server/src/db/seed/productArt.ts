import { glyphFor } from '@temo/shared';
/**
 * Generates original product artwork as SVG (soft gradient "studio" backdrop + line drawing),
 * so the demo ships with zero third-party images. Each product gets several angles.
 */
const drawing = (key: string) => glyphFor(key)
  .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).map(([k, v]) => `${k}="${v}"`).join(' ')}/>`).join('');

const PALETTES = [[24, 40], [340, 10], [200, 230], [140, 170], [265, 290], [45, 25], [180, 200], [0, 30]];

export function productSvg(emoji: string, seed: number, angle: number): string {
  const [h1, h2] = PALETTES[(seed + angle) % PALETTES.length];
  const rot = [-8, 6, 0, -3][angle % 4];
  const scale = [1, 0.82, 1.12, 0.92][angle % 4];
  const size = Math.round(250 * scale);
  const deco = angle % 2 === 0
    ? `<circle cx="490" cy="110" r="150" fill="#fff" opacity=".35"/><circle cx="80" cy="540" r="120" fill="hsl(${h2} 85% 75%)" opacity=".25"/>`
    : `<rect x="-60" y="380" width="760" height="300" rx="40" fill="#fff" opacity=".35" transform="rotate(-8 300 500)"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h1} 90% 95%)"/><stop offset="1" stop-color="hsl(${h2} 80% 85%)"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#g)"/>${deco}
<ellipse cx="300" cy="${430 + Math.round(40 * scale)}" rx="${Math.round(150 * scale)}" ry="22" fill="#000" opacity=".09"/>
<g transform="rotate(${rot} 300 300) translate(${300 - size / 2} ${300 - size / 2}) scale(${size / 24})" fill="#fff" fill-opacity=".7" stroke="hsl(${h1} 45% 30%)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round">${drawing(emoji)}</g>
</svg>`;
}
