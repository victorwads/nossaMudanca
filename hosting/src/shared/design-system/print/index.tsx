import type { ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { FragileGlassIcon } from '../typography';

/** Matriz de módulos de um QR code: `true` representa um módulo escuro. */
export type QrMatrix = readonly (readonly boolean[])[];

export function QrCode({ matrix, title }: { matrix: QrMatrix; title: string }) {
  const size = matrix.length;
  /** Zona de silêncio mínima aceitável para leitura (2 módulos). */
  const quiet = 2;
  const total = size + quiet * 2;
  return (
    <svg
      viewBox={`0 0 ${total} ${total}`}
      role="img"
      aria-label={title}
      shapeRendering="crispEdges"
    >
      <rect width={total} height={total} fill="#fff" />
      {matrix.flatMap((row, y) =>
        row.map((dark, x) =>
          dark ? (
            <rect key={`${x}-${y}`} x={x + quiet} y={y + quiet} width={1} height={1} fill="#000" />
          ) : null,
        ),
      )}
    </svg>
  );
}

export interface LabelCardProps {
  code: string;
  category: string;
  lines: readonly string[];
  qr: QrMatrix;
  qrTitle: string;
  /** Selo de caixa frágil (faixa preta com taça), com o tamanho do texto em mm. */
  fragile?: { text: string; sizeMm: number } | null;
  preview?: boolean;
}

/** Etiqueta física de 58 × 34 mm (modelo "Caixa de mudança"). */
export function LabelCard({
  code,
  category,
  lines,
  qr,
  qrTitle,
  fragile,
  preview = false,
}: LabelCardProps) {
  return (
    <div className={preview ? 'ds-label ds-label--preview' : 'ds-label'}>
      <div className="ds-label__code">{code}</div>
      <div className="ds-label__category">{category}</div>
      <ul className="ds-label__lines">
        {lines.map((line, index) => (
          <li key={index} className="ds-label__line">
            {line}
          </li>
        ))}
      </ul>
      {fragile ? (
        <div className="ds-label__fragile">
          <FragileGlassIcon crackColor="#000" />
          <span style={{ fontSize: `${fragile.sizeMm}mm` }}>{fragile.text}</span>
        </div>
      ) : null}
      <div className="ds-label__qr">
        <QrCode matrix={qr} title={qrTitle} />
      </div>
    </div>
  );
}

export interface FragileLabelCardProps {
  /** "FRÁGIL", no maior tamanho que cabe (mm). */
  title: string;
  titleSizeMm: number;
  /** Aviso (ex.: "Cuidado — contém vidro"). */
  note: string;
  /** Código da caixa, pequeno. */
  code: string;
  /** Nome acessível da etiqueta. */
  label: string;
  preview?: boolean;
}

/** Etiqueta FRÁGIL separada, mesmo papel de 58 × 34 mm da etiqueta da caixa. */
export function FragileLabelCard({
  title,
  titleSizeMm,
  note,
  code,
  label,
  preview = false,
}: FragileLabelCardProps) {
  return (
    <div
      className={
        preview ? 'ds-label ds-fragile-label ds-label--preview' : 'ds-label ds-fragile-label'
      }
      role="img"
      aria-label={label}
    >
      <div className="ds-fragile-label__frame" />
      <div className="ds-fragile-label__title" style={{ fontSize: `${titleSizeMm}mm` }}>
        {title}
      </div>
      <div className="ds-fragile-label__icon">
        <FragileGlassIcon size="100%" />
      </div>
      <div className="ds-fragile-label__note">{note}</div>
      <div className="ds-fragile-label__code">{code}</div>
    </div>
  );
}

export function LabelGallery({ children }: { children: ReactNode }) {
  return <div className="ds-label-gallery">{children}</div>;
}

/** QR grande para mostrar na tela (ex.: convite). */
export function QrBox({ matrix, title }: { matrix: QrMatrix; title: string }) {
  return (
    <div className="ds-qr-box">
      <QrCode matrix={matrix} title={title} />
    </div>
  );
}

/** Conteúdo exibido somente na impressão do navegador (fora da árvore visual do app). */
export function PrintSheet({ children }: { children: ReactNode }) {
  return createPortal(<div className="ds-print-sheet">{children}</div>, document.body);
}
