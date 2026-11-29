import { MOVING_BOX_LAYOUT as layout } from '../models/label';
import type { PrintOrientation } from '../models/printOrientation';

const STYLE_ID = 'labels-print-orientation';

/**
 * CSS de impressão em pé: página 34 × 58 mm e cada etiqueta (58 × 34 mm) girada 90°, ocupando
 * a página inteira. Sobrepõe o @page padrão (deitado) do Design System só durante a impressão.
 */
export function portraitPrintCss(): string {
  const { width, height } = layout;
  return [
    '@media print {',
    `  @page { size: ${height}mm ${width}mm; margin: 0; }`,
    `  .ds-print-sheet { width: ${height}mm; overflow: hidden; }`,
    '  .ds-print-sheet .ds-label {',
    '    transform-origin: 0 0;',
    `    transform: translateX(${height}mm) rotate(90deg);`,
    `    margin-bottom: ${width - height}mm;`,
    '  }',
    '}',
  ].join('\n');
}

/** Abre a impressão do navegador na orientação escolhida. */
export function printWithBrowser(orientation: PrintOrientation, doc: Document = document): void {
  doc.getElementById(STYLE_ID)?.remove();
  if (orientation === 'portrait') {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = portraitPrintCss();
    doc.head.appendChild(style);
    doc.defaultView?.addEventListener('afterprint', () => style.remove(), { once: true });
  }
  doc.defaultView?.print();
}
