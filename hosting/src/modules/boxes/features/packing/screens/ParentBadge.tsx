import { Badge, BadgeLink } from '@design/feedback';
import type { ParentBadge as ParentBadgeData } from './nesting';

/** "dentro de CX-00N": leva à caixa mãe; removida, fica sem link. */
export function ParentBadge({ parent }: { parent: ParentBadgeData }) {
  return parent.to ? (
    <BadgeLink to={parent.to}>{parent.label}</BadgeLink>
  ) : (
    <Badge tone="neutral">{parent.label}</Badge>
  );
}
