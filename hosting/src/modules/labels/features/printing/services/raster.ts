import type { QrMatrix } from '@design/print';
import { FRAGILE_GLASS_PATHS } from '@design/typography';
import {
  FRAGILE_LABEL_LAYOUT as fragileLayout,
  fragileBadgeSize,
  fragileTitleSize,
  MOVING_BOX_LAYOUT as layout,
  QR_QUIET_MODULES,
  type FragileLabelText,
  type LabelText,
} from '../models/label';
import { RASTER_THRESHOLD } from '../models/printEnergy';
import { DEFAULT_PRINT_ORIENTATION, type PrintOrientation } from '../models/printOrientation';
import { PD01_ROW_BYTES } from './pd01';

const PRINT_WIDTH_PX = PD01_ROW_BYTES * 8;

/**
 * Pixels por mm do layout largo. Em pé, o lado curto (34 mm) ocupa toda a largura do cabeçote
 * (384 px) e o conteúdo inteiro escala junto; deitada, 200 dpi limitado aos 384 px.
 */
export function labelScale(orientation: PrintOrientation): number {
  return orientation === 'portrait'
    ? PRINT_WIDTH_PX / layout.height
    : Math.min(200 / 25.4, PRINT_WIDTH_PX / layout.width);
}

export interface RgbaImage {
  data: ArrayLike<number>;
  width: number;
  height: number;
}

/**
 * Posição do QR em pixels inteiros: módulos do mesmo tamanho (sem antialias), com a zona de
 * silêncio incluída, centralizados no quadrado do layout.
 */
export function qrPlacement(size: number, scale: number): { x: number; y: number; cell: number } {
  const modules = size + QR_QUIET_MODULES * 2;
  const box = layout.qr.width * scale;
  const cell = Math.max(1, Math.floor(box / modules));
  const margin = Math.floor((box - cell * modules) / 2) + QR_QUIET_MODULES * cell;
  return {
    x: Math.round(layout.qr.x * scale) + margin,
    y: Math.round(layout.qr.y * scale) + margin,
    cell,
  };
}

/** Gira uma imagem RGBA 90° no sentido horário (largura e altura se invertem). */
export function rotateClockwise({ data, width, height }: RgbaImage): RgbaImage {
  const rotated = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const from = (y * width + x) * 4;
      const to = (x * height + (height - 1 - y)) * 4;
      for (let channel = 0; channel < 4; channel++)
        rotated[to + channel] = data[from + channel] ?? 0;
    }
  }
  return { data: rotated, width: height, height: width };
}

/** Converte uma imagem RGBA em linhas monocromáticas de 48 bytes (bit = ponto preto). */
export function packRaster(
  { data, width, height }: RgbaImage,
  threshold = RASTER_THRESHOLD,
): Uint8Array[] {
  if (width < 1 || width > PRINT_WIDTH_PX || data.length !== width * height * 4) {
    throw new RangeError('Raster inválido.');
  }
  const offset = Math.floor((PRINT_WIDTH_PX - width) / 2);
  const rows: Uint8Array[] = [];
  for (let y = 0; y < height; y++) {
    const row = new Uint8Array(PD01_ROW_BYTES);
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const alpha = (data[i + 3] ?? 0) / 255;
      const luminance =
        (0.2126 * (data[i] ?? 255) +
          0.7152 * (data[i + 1] ?? 255) +
          0.0722 * (data[i + 2] ?? 255)) *
          alpha +
        255 * (1 - alpha);
      if (luminance < threshold) {
        const byte = (x + offset) >> 3;
        row[byte] = (row[byte] ?? 0) | (1 << ((x + offset) % 8));
      }
    }
    rows.push(row);
  }
  return rows;
}

function fit(context: CanvasRenderingContext2D, text: string, maxWidthPx: number): string {
  if (context.measureText(text).width <= maxWidthPx) return text;
  const characters = Array.from(text);
  let length = characters.length;
  while (
    length > 0 &&
    context.measureText(characters.slice(0, length).join('').trimEnd() + '...').width > maxWidthPx
  )
    length--;
  return characters.slice(0, length).join('').trimEnd() + '...';
}

/** Quebra o texto em até `maxLines` linhas que cabem na largura (a última com reticências). */
export function wrapLines(
  measure: (text: string) => number,
  text: string,
  maxWidthPx: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';
  for (const [index, word] of words.entries()) {
    const candidate = current ? `${current} ${word}` : word;
    if (!current || measure(candidate) <= maxWidthPx) {
      current = candidate;
      continue;
    }
    if (lines.length === maxLines - 1) {
      current = [current, ...words.slice(index)].join(' ');
      break;
    }
    lines.push(current);
    current = word;
  }
  if (current) lines.push(current);
  return lines;
}

/** Tamanho (px) do maior texto em negrito que cabe na largura, partindo de `sizePx`. */
function shrinkToFit(
  context: CanvasRenderingContext2D,
  text: string,
  sizePx: number,
  maxWidthPx: number,
) {
  let size = sizePx;
  context.font = `bold ${size}px Arial`;
  while (size > 4 && context.measureText(text).width > maxWidthPx) {
    size -= 1;
    context.font = `bold ${size}px Arial`;
  }
  return size;
}

/** Taça (viewBox 24) desenhada em `size` px a partir de (x, y), com a trinca na cor do fundo. */
function drawGlass(
  context: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  colors: { glass: string; crack: string },
) {
  context.save();
  context.translate(x, y);
  context.scale(size / 24, size / 24);
  context.fillStyle = colors.glass;
  context.fill(new Path2D(FRAGILE_GLASS_PATHS.glass));
  context.strokeStyle = colors.crack;
  context.lineWidth = 1.3;
  context.lineCap = 'round';
  context.lineJoin = 'round';
  context.stroke(new Path2D(FRAGILE_GLASS_PATHS.crack));
  context.restore();
}

/** Canvas branco no tamanho da etiqueta (58 × 34 mm na escala da orientação). */
async function labelCanvas(orientation: PrintOrientation, doc: Document) {
  const scale = labelScale(orientation);
  const canvas = doc.createElement('canvas');
  canvas.width = Math.round(layout.width * scale);
  canvas.height = Math.round(layout.height * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas indisponível.');
  await doc.fonts.ready;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = '#000';
  context.textBaseline = 'top';
  return { canvas, context, scale };
}

/** Linhas da PD01, giradas 90° quando em pé para preencher o papel. */
function toRows(
  canvas: HTMLCanvasElement,
  context: CanvasRenderingContext2D,
  orientation: PrintOrientation,
) {
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return packRaster(orientation === 'portrait' ? rotateClockwise(image) : image, RASTER_THRESHOLD);
}

/**
 * Desenha a etiqueta num canvas (mesmo layout da prévia) e devolve as linhas para a PD01,
 * girada 90° quando em pé para preencher o papel.
 */
export async function renderLabelRaster(
  text: LabelText,
  qr: QrMatrix,
  orientation: PrintOrientation = DEFAULT_PRINT_ORIENTATION,
  doc: Document = document,
): Promise<Uint8Array[]> {
  const { canvas, context, scale } = await labelCanvas(orientation, doc);

  const blocks = [
    { spec: layout.code, lines: [text.code] },
    { spec: layout.category, lines: [text.category] },
    { spec: layout.lines, lines: text.lines },
  ];
  for (const { spec, lines } of blocks) {
    context.font = `${spec.weight} ${spec.size * scale}px Arial`;
    lines.forEach((line, index) => {
      context.fillText(
        fit(context, line, spec.maxWidth * scale),
        spec.x * scale,
        (spec.y + index * spec.size * 1.2) * scale,
      );
    });
  }

  const placement = qrPlacement(qr.length, scale);
  qr.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      context.fillRect(
        placement.x + x * placement.cell,
        placement.y + y * placement.cell,
        placement.cell,
        placement.cell,
      );
    }),
  );

  if (text.fragile) {
    // Faixa preta com taça e "FRÁGIL" em branco, embaixo dos itens (o QR não muda).
    const badge = layout.fragileBadge;
    context.fillRect(badge.x * scale, badge.y * scale, badge.width * scale, badge.height * scale);
    const iconY = badge.y + (badge.height - badge.icon) / 2;
    drawGlass(context, (badge.x + badge.gap) * scale, iconY * scale, badge.icon * scale, {
      glass: '#fff',
      crack: '#000',
    });
    const textX = badge.x + badge.gap * 2 + badge.icon;
    const room = (badge.width - badge.icon - badge.gap * 3) * scale;
    shrinkToFit(context, text.fragile, fragileBadgeSize(text.fragile) * scale, room);
    context.fillStyle = '#fff';
    context.textBaseline = 'middle';
    context.fillText(text.fragile, textX * scale, (badge.y + badge.height / 2) * scale);
    context.fillStyle = '#000';
    context.textBaseline = 'top';
  }

  return toRows(canvas, context, orientation);
}

/**
 * Etiqueta FRÁGIL separada: moldura, "FRÁGIL" o maior possível, taça, aviso e o código pequeno.
 * Mesmo papel e mesma rotação da etiqueta da caixa.
 */
export async function renderFragileRaster(
  text: FragileLabelText,
  orientation: PrintOrientation = DEFAULT_PRINT_ORIENTATION,
  doc: Document = document,
): Promise<Uint8Array[]> {
  const { canvas, context, scale } = await labelCanvas(orientation, doc);
  const { frame, title, icon, note, code } = fragileLayout;

  context.lineWidth = frame.stroke * scale;
  const half = frame.stroke / 2;
  context.strokeRect(
    (frame.inset + half) * scale,
    (frame.inset + half) * scale,
    (fragileLayout.width - 2 * (frame.inset + half)) * scale,
    (fragileLayout.height - 2 * (frame.inset + half)) * scale,
  );

  shrinkToFit(context, text.title, fragileTitleSize(text.title) * scale, title.maxWidth * scale);
  context.fillText(text.title, title.x * scale, title.y * scale);

  drawGlass(context, icon.x * scale, icon.y * scale, icon.size * scale, {
    glass: '#000',
    crack: '#fff',
  });

  context.font = `bold ${note.size * scale}px Arial`;
  const noteLines = wrapLines(
    (line) => context.measureText(line).width,
    text.note,
    note.maxWidth * scale,
    note.maxLines,
  );
  noteLines.forEach((line, index) => {
    context.fillText(
      fit(context, line, note.maxWidth * scale),
      note.x * scale,
      (note.y + index * note.size * 1.2) * scale,
    );
  });

  context.font = `normal ${code.size * scale}px Arial`;
  context.fillText(fit(context, text.code, code.maxWidth * scale), code.x * scale, code.y * scale);

  return toRows(canvas, context, orientation);
}
