import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router';
import { useTranslation } from '@/shared/i18n';
import { Button } from '../buttons';
import { CodeBlock } from '../docs';
import { EmptyState } from '../feedback';
import { TextField } from '../forms';
import { Example } from './Example';
import { reference, searchEntries, type Entry } from './reference';
import { labels, type Labels } from './labels';
import './catalog.css';
function Specimen({ entry, t }: { entry: Entry; t: Labels }) {
  const [open, setOpen] = useState(false);
  const gated = ['scene3d', 'viewer3d', 'print'].includes(entry.group);
  return (
    <article className="catalog-spec" id={entry.id} aria-labelledby="catalog-name">
      <div>
        <span className="catalog-tag">@design/{entry.group}</span>
        <h2 id="catalog-name">
          <Link to={`#${entry.id}`}>{entry.name}</Link>
        </h2>
      </div>
      <section>
        <h3>{t.example}</h3>
        <div className="catalog-stage">
          {gated && (
            <div className="catalog-gate">
              {!open && <p>{t.gate}</p>}
              <Button variant="secondary" onClick={() => setOpen(!open)}>
                {open ? t.close : t.open}
              </Button>
            </div>
          )}
          {(!gated || open) && (
            <div className="catalog-demo">
              <Example entry={entry} />
            </div>
          )}
        </div>
      </section>
      <CodeBlock
        title={t.import}
        language="ts"
        code={`import { ${entry.name} } from '@design/${entry.group}';`}
        copy={t.copy}
        copied={t.copied}
        copyFailed={t.copyFailed}
      />
      <section>
        <h3>{t.api}</h3>
        <ul className="catalog-props">
          {entry.props.split('; ').map((prop) => (
            <li key={prop}>
              <code>{prop}</code>
            </li>
          ))}
        </ul>
      </section>
    </article>
  );
}
const groups = Object.keys(reference).sort();
export function DesignSystemPreview() {
  const { current } = useTranslation();
  const t = current.locale.startsWith('pt') ? labels.pt : labels.en;
  const { hash } = useLocation();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [dark, setDark] = useState(
    () => getComputedStyle(document.documentElement).colorScheme === 'dark',
  );
  useEffect(() => {
    const html = document.documentElement;
    const old = html.getAttribute('data-theme');
    html.setAttribute('data-theme', dark ? 'dark' : 'light');
    return () => {
      if (old === null) html.removeAttribute('data-theme');
      else html.setAttribute('data-theme', old);
    };
  }, [dark]);
  const matches = searchEntries(query);
  const active = matches.find((e) => `#${e.id}` === hash.split('/')[0]) ?? matches[0];
  const filtering = Boolean(query.trim());
  return (
    <main className="catalog">
      <header className="catalog-head">
        <div>
          <span className="catalog-kicker">{t.eyebrow}</span>
          <h1>Design System</h1>
        </div>
        <div className="catalog-theme">
          <Button variant="secondary" onClick={() => setDark(!dark)}>
            {dark ? t.light : t.dark}
          </Button>
        </div>
      </header>
      <div className="catalog-layout">
        <aside className="catalog-aside">
          <TextField
            label={t.search}
            type="search"
            placeholder={t.hint}
            value={query}
            onChange={setQuery}
          />
          <h2 className="catalog-index-label">
            {filtering ? t.results : t.library}{' '}
            <span aria-live="polite">
              {matches.length} {t.components}
            </span>
          </h2>
          <nav className="catalog-index" aria-label={t.library}>
            {groups.map((group) => {
              const items = matches.filter((e) => e.group === group);
              return (
                items.length > 0 && (
                  <details
                    key={`${group}-${filtering}`}
                    open={filtering || active?.group === group}
                  >
                    <summary>
                      {group}
                      <span>{items.length}</span>
                    </summary>
                    {items.map((e) => (
                      <Link
                        key={e.id}
                        to={`#${e.id}`}
                        aria-current={active?.id === e.id ? 'page' : undefined}
                      >
                        {e.name}
                      </Link>
                    ))}
                  </details>
                )
              );
            })}
          </nav>
          <select
            className="catalog-picker ds-input"
            aria-label={t.choose}
            value={active?.id ?? ''}
            disabled={!active}
            onChange={(event) => {
              void navigate(`#${event.target.value}`);
            }}
          >
            {groups.map((group) => {
              const items = matches.filter((e) => e.group === group);
              return (
                items.length > 0 && (
                  <optgroup key={group} label={group}>
                    {items.map((e) => (
                      <option key={e.id} value={e.id}>
                        {e.name}
                      </option>
                    ))}
                  </optgroup>
                )
              );
            })}
          </select>
        </aside>
        <div className="catalog-content">
          {active ? (
            <Specimen key={active.id} entry={active} t={t} />
          ) : (
            <EmptyState
              title={t.none}
              description={t.retry}
              action={<Button onClick={() => setQuery('')}>{t.clear}</Button>}
            />
          )}
        </div>
      </div>
    </main>
  );
}
