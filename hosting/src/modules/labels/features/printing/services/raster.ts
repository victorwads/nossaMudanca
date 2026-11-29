import type { QrMatrix } from '@design/print';
import { MOVING_BOX_LAYOUT as layout, type LabelText } from '../models/label';
import {
  DEFAULT_PRINT_DENSITY,
  DENSITY_THRESHOLD,
  type PrintDensity,
} from '../models/printDensity';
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
  threshold = DENSITY_THRESHOLD[DEFAULT_PRINT_DENSITY],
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

/**
 * Desenha a etiqueta num canvas (mesmo layout da prévia) e devolve as linhas para a PD01,
 * girada 90° quando em pé para preencher o papel.
 */
export async function renderLabelRaster(
  text: LabelText,
  qr: QrMatrix,
  density: PrintDensity = DEFAULT_PRINT_DENSITY,
  orientation: PrintOrientation = DEFAULT_PRINT_ORIENTATION,
  doc: Document = document,
): Promise<Uint8Array[]> {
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

  const modules = qr.length + 2;
  const cell = (layout.qr.width * scale) / modules;
  qr.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (!dark) return;
      context.fillRect(
        Math.floor(layout.qr.x * scale + (x + 1) * cell),
        Math.floor(layout.qr.y * scale + (y + 1) * cell),
        Math.ceil(cell),
        Math.ceil(cell),
      );
    }),
  );

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  return packRaster(
    orientation === 'portrait' ? rotateClockwise(image) : image,
    DENSITY_THRESHOLD[density],
  );
}
