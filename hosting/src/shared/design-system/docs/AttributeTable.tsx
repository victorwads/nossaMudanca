export interface DocAttribute {
  name: string;
  type: string;
  required: boolean | null;
  description?: string;
}

interface AttributeTableProps {
  rows: readonly DocAttribute[];
  labels: {
    attribute: string;
    type: string;
    required: string;
    description: string;
    yes: string;
    no: string;
  };
}

export function AttributeTable({ rows, labels }: AttributeTableProps) {
  return (
    <table className="ds-docs-attributes">
      <thead>
        <tr>
          <th scope="col">{labels.attribute}</th>
          <th scope="col">{labels.type}</th>
          <th scope="col">{labels.required}</th>
          <th scope="col">{labels.description}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(({ name, type, required, description }) => (
          <tr key={name}>
            <th scope="row">
              <code>{name}</code>
            </th>
            <td>
              <code>{type}</code>
            </td>
            <td>{required === null ? '—' : required ? labels.yes : labels.no}</td>
            <td>{description ?? '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
