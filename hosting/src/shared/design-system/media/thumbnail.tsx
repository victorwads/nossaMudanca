export function Thumbnail({
  url,
  alt,
  color,
}: {
  url?: string | undefined;
  alt: string;
  color?: string | undefined;
}) {
  return (
    <span className="ds-catalog-thumb" style={{ backgroundColor: color }}>
      {url ? (
        <img src={url} alt={alt} loading="lazy" />
      ) : (
        <span role="img" aria-label={alt}>
          ◇
        </span>
      )}
    </span>
  );
}
