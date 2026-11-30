import { useState, type ReactNode } from 'react';
import { Button } from '../buttons';
import './styles.css';

interface GuideProps {
  title: string;
  subtitle: string;
  eyebrow: string;
  indexLabel: string;
  sections: readonly {
    id: string;
    title: string;
    intro: string;
    fields: Readonly<Record<string, string>>;
    children?: ReactNode;
  }[];
}

export function DocumentationGuide({ title, subtitle, eyebrow, indexLabel, sections }: GuideProps) {
  return (
    <main className="ds-docs">
      <header className="ds-docs__hero">
        <span className="ds-docs__eyebrow">{eyebrow}</span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>
      <div className="ds-docs__layout">
        <nav className="ds-docs__index" aria-label={indexLabel}>
          <p>{indexLabel}</p>
          <ol>
            {sections.map(({ id, title }, index) => (
              <li key={id}>
                <a href={`#${id}`}>
                  <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                  {title}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="ds-docs__sections">
          {sections.map(({ id, title, intro, fields, children }, index) => (
            <section
              key={id}
              id={id}
              className="ds-docs__section"
              tabIndex={-1}
              aria-labelledby={`${id}-title`}
            >
              <h2 id={`${id}-title`}>
                <span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
                {title}
              </h2>
              <p>{intro}</p>
              <dl>
                {Object.entries(fields).map(([label, description]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{description}</dd>
                  </div>
                ))}
              </dl>
              {children}
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}

interface CodeExampleProps {
  title: string;
  code: string;
  copy: string;
  copied: string;
  copyFailed: string;
}

export function CodeExample({ title, code, copy, copied, copyFailed }: CodeExampleProps) {
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setStatus('success');
    } catch {
      setStatus('error');
    }
  }
  return (
    <figure className="ds-docs-code">
      <figcaption>
        <span>{title}</span>
        <Button
          size="small"
          variant="secondary"
          onClick={() => {
            void copyCode();
          }}
        >
          {copy}
        </Button>
      </figcaption>
      <pre tabIndex={0} aria-label={title}>
        <code>{code}</code>
      </pre>
      <span className="ds-docs-code__status" role="status">
        {status === 'success' ? copied : status === 'error' ? copyFailed : null}
      </span>
    </figure>
  );
}
