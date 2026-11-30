export interface DocAttribute {
  name: string;
  type: string;
  required: boolean | null;
  description?: string;
}

interface AttributeTableProps {
  rows: readonly DocAttribute[];
  compact?: boolean;
  caption?: string;
  labels: {
    attribute: string;
    type: string;
    required: string;
    description: string;
    yes: string;
    no: string;
  };
}

export function AttributeTable({ rows, labels, compact, caption }: AttributeTableProps) {
  return (
    <table className="ds-docs-attributes" data-compact={compact}>
      {caption && <caption>{caption}</caption>}
      <thead>
        <tr>
          <th scope="col">{labels.attribute}</th>
          <th scope="col">{labels.type}</th>
          <th scope="col">{labels.required}</th>
          {!compact && <th scope="col">{labels.description}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, type, required, description }) => (
          <tr key={name}>
            <th scope="row">
              <code>{name}</code>
              {compact && description && <small>{description}</small>}
            </th>
            <td>
              <code>{type}</code>
            </td>
            <td>{required === null ? '—' : required ? labels.yes : labels.no}</td>
            {!compact && <td>{description ?? '—'}</td>}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
