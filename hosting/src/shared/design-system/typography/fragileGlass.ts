/** Bojo, haste e base da taça (viewBox 24 × 24, preenchidos). */
const GLASS = 'M6 2.5h12v5.5c0 3.6-2.5 6.3-5.25 6.7V19.5H16v2H8v-2h3.25v-4.8C8.5 14.3 6 11.6 6 8z';
/** Trinca no bojo (traço na cor do fundo). */
const CRACK = 'M10.5 3.5l2 2.5-1.6 1.8 1.9 2.4';

/** Taça com trinca: ícone de frágil, igual na tela (SVG) e nas etiquetas (canvas). */
export const FRAGILE_GLASS_PATHS = { glass: GLASS, crack: CRACK } as const;
