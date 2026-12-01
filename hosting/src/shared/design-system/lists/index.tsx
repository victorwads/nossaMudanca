import type { ReactNode } from 'react';
import { Link } from 'react-router';
import './dataTable.css';

export function List({ children, label }: { children: ReactNode; label?: string }) {
  return (
    <ul className="ds-list" aria-label={label}>
      {children}
    </ul>
  );
}

export interface ListItemProps {
  title: ReactNode;
  subtitle?: ReactNode;
  wrapText?: boolean;
  leading?: ReactNode;
  trailing?: ReactNode;
  /** Mostra a seta de navegação no fim do item. */
  chevron?: boolean;
  current?: boolean;
  to?: string;
  /** Torna título/subtítulo um botão (ex.: abrir detalhes) sem afetar os controles do fim. */
  onSelect?: () => void;
}

export function ListItem({
  title,
  subtitle,
  wrapText,
  leading,
  trailing,
  chevron = false,
  current = false,
  to,
  onSelect,
}: ListItemProps) {
  const content = (
    <>
      {leading}
      {onSelect ? (
        <button
          type="button"
          className="ds-list-item__select"
          onClick={onSelect}
          aria-current={current ? 'page' : undefined}
        >
          <span className="ds-list-item__title">{title}</span>
          {subtitle && <span className="ds-list-item__subtitle">{subtitle}</span>}
        </button>
      ) : (
        <span className="ds-list-item__body">
          <span className="ds-list-item__title">{title}</span>
          {subtitle && <span className="ds-list-item__subtitle">{subtitle}</span>}
        </span>
      )}
      {(trailing !== undefined || chevron) && (
        <span className="ds-list-item__trailing">
          {trailing}
          {chevron && <span aria-hidden="true">›</span>}
        </span>
      )}
    </>
  );
  return (
    <li data-wrap-text={wrapText}>
      {to ? (
        <Link
          className="ds-list-item ds-list-item--link"
          to={to}
          aria-current={current ? 'page' : undefined}
        >
          {content}
        </Link>
      ) : (
        <div className="ds-list-item" data-current={current ? '' : undefined}>
          {content}
        </div>
      )}
    </li>
  );
}

export interface DataTableColumn {
  id: string;
  label: string;
}

export interface DataTableCell {
  text: string;
  /** Valor estimado: ganha o marcador ≈ com a explicação em estimatedLabel. */
  estimated?: boolean;
}

export interface DataTableRow {
  id: string;
  title: string;
  subtitle?: string;
  /** Uma célula por coluna, na mesma ordem. */
  cells: readonly DataTableCell[];
}

export interface DataTableProps {
  /** Nome da tabela para leitores de tela. */
  label: string;
  /** Título da primeira coluna (o cabeçalho de cada linha). */
  headerLabel: string;
  columns: readonly DataTableColumn[];
  rows: readonly DataTableRow[];
  /** Linha de total, fixa no fim. */
  footer?: Omit<DataTableRow, 'id'>;
  /** Explicação do marcador ≈ das células estimadas. */
  estimatedLabel?: string;
}

/** Tabela numérica; em espaços estreitos cada linha vira um cartão com o nome da coluna ao lado do valor. */
export function DataTable({
  label,
  headerLabel,
  columns,
  rows,
  footer,
  estimatedLabel,
}: DataTableProps) {
  const cells = (row: Pick<DataTableRow, 'cells'>) =>
    columns.map((column, index) => {
      const cell = row.cells[index];
      return (
        <td key={column.id} role="cell">
          <span className="ds-data-table__cell-label" aria-hidden="true">
            {column.label}
          </span>
          <span className="ds-data-table__value">
            {cell?.estimated && (
              <span className="ds-data-table__estimate">
                <span aria-hidden="true">≈</span>
                {estimatedLabel && <span className="ds-visually-hidden">{estimatedLabel}: </span>}
              </span>
            )}
            {cell?.text}
          </span>
        </td>
      );
    });
  const header = (row: Pick<DataTableRow, 'title' | 'subtitle'>) => (
    <th scope="row" role="rowheader">
      <span className="ds-data-table__title">{row.title}</span>
      {row.subtitle && <span className="ds-data-table__subtitle">{row.subtitle}</span>}
    </th>
  );
  return (
    <div className="ds-data-table">
      <table aria-label={label} role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th scope="col" role="columnheader">
              {headerLabel}
            </th>
            {columns.map((column) => (
              <th key={column.id} scope="col" role="columnheader">
                {column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {rows.map((row) => (
            <tr key={row.id} role="row">
              {header(row)}
              {cells(row)}
            </tr>
          ))}
        </tbody>
        {footer && (
          <tfoot role="rowgroup">
            <tr role="row">
              {header(footer)}
              {cells(footer)}
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
}
