import { Button } from '@design/buttons';
import { Badge } from '@design/feedback';
import { List, ListItem } from '@design/lists';
import { Avatar } from '@design/media';
import { Code } from '@design/typography';

export interface MemberRow {
  uid: string;
  name: string;
  photoURL?: string | undefined;
  badge?: string | null;
  remove?: { label: string; onRemove: () => void };
}

export function MemberList({ members }: { members: readonly MemberRow[] }) {
  return (
    <List>
      {members.map((member) => (
        <ListItem
          key={member.uid}
          leading={<Avatar name={member.name} photoURL={member.photoURL ?? null} />}
          title={member.name}
          subtitle={<Code>{member.uid}</Code>}
          trailing={
            member.remove ? (
              <Button
                variant="danger"
                size="icon"
                onClick={member.remove.onRemove}
                accessibleLabel={member.remove.label}
              >
                ×
              </Button>
            ) : (
              member.badge && <Badge tone="neutral">{member.badge}</Badge>
            )
          }
        />
      ))}
    </List>
  );
}
