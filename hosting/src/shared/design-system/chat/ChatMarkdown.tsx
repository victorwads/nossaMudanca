import Markdown from 'react-markdown';

const elements = [
  'p',
  'strong',
  'em',
  'ul',
  'ol',
  'li',
  'a',
  'pre',
  'code',
  'br',
  'blockquote',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
];

/** Raw markup and remote images are not part of the chat text format. */
export function ChatMarkdown({ text }: { text: string }) {
  if (!text) return null;
  return (
    <div className="ds-chat-markdown">
      <Markdown
        skipHtml
        allowedElements={elements}
        unwrapDisallowed
        components={{
          a: ({ href, children }) =>
            href ? (
              <a href={href} rel="noreferrer noopener">
                {children}
              </a>
            ) : (
              <>{children}</>
            ),
        }}
      >
        {text}
      </Markdown>
    </div>
  );
}
