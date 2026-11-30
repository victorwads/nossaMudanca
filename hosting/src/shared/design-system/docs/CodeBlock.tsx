import { useMemo, useState } from 'react';
import { Button } from '../buttons';
import { highlightCode, type CodeLanguage } from './highlight';

interface CodeBlockProps {
  title: string;
  code: string;
  language: CodeLanguage;
  copy: string;
  copied: string;
  copyFailed: string;
}

export function CodeBlock({ title, code, language, copy, copied, copyFailed }: CodeBlockProps) {
  const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle');
  const tokens = useMemo(() => highlightCode(code, language), [code, language]);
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
        <code>
          {tokens.map(({ offset, text, kind }) => (
            <span key={offset} className={`ds-docs-code__token--${kind}`}>
              {text}
            </span>
          ))}
        </code>
      </pre>
      <span className="ds-docs-code__status" role="status">
        {status === 'success' ? copied : status === 'error' ? copyFailed : null}
      </span>
    </figure>
  );
}
