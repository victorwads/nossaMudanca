import { Button, ButtonLink } from '../buttons';
import { Collapsible, Row, Stack } from '../containers';
import { List, ListItem } from '../lists';
import { Text } from '../typography';
import { Banner } from './index';

export interface FailureItem {
  id: string;
  /** What failed (e.g. "Photo 3 in CX-001"). */
  title: string;
  /** Why it failed, already in the user's language. */
  reason: string;
  /** Where to look at it (e.g. the conversation that ran the work). */
  to?: string;
}

export interface FailureDetailsProps {
  summary: string;
  /** Extra lines under the summary (retry schedule, exhausted attempts…). */
  hints?: readonly string[];
  detailsTitle: string;
  items: readonly FailureItem[];
  /** Required on purpose: no queue can show failures without a way to retry or clear them. */
  onRetry: () => void;
  onClear: () => void;
  retryLabel: string;
  clearLabel: string;
  retryDisabled?: boolean;
  /** Optional shortcut beside the buttons (e.g. open the review conversation). */
  link?: { to: string; label: string };
}

/** One failure block for every background queue: summary, reason per failure, retry and clear. */
export function FailureDetails({
  summary,
  hints = [],
  detailsTitle,
  items,
  onRetry,
  onClear,
  retryLabel,
  clearLabel,
  retryDisabled = false,
  link,
}: FailureDetailsProps) {
  return (
    <Stack gap={2}>
      <Banner tone="warning">
        <Stack gap={1}>
          <Text variant="strong">{summary}</Text>
          {hints.map((hint) => (
            <Text key={hint}>{hint}</Text>
          ))}
        </Stack>
      </Banner>
      {items.length > 0 && (
        <Collapsible title={detailsTitle}>
          <List label={detailsTitle}>
            {items.map(({ id, title, reason, to }) => (
              <ListItem
                key={id}
                title={title}
                subtitle={reason}
                wrapText
                {...(to ? { to, chevron: true } : {})}
              />
            ))}
          </List>
        </Collapsible>
      )}
      <Row>
        <Button variant="secondary" disabled={retryDisabled} onClick={onRetry}>
          {retryLabel}
        </Button>
        <Button variant="ghost" onClick={onClear}>
          {clearLabel}
        </Button>
        {link && (
          <ButtonLink to={link.to} variant="ghost">
            {link.label}
          </ButtonLink>
        )}
      </Row>
    </Stack>
  );
}
