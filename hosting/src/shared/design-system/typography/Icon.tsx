import { Wrench } from 'lucide-react';
import { iconRegistry } from './iconRegistry';

export function Icon({
  name,
  size = 16,
  className,
}: {
  name: string;
  size?: number;
  className?: string;
}) {
  const Glyph = iconRegistry[name] ?? Wrench;
  return (
    <Glyph
      aria-hidden="true"
      focusable="false"
      size={size}
      strokeWidth={1.75}
      className={className}
    />
  );
}
