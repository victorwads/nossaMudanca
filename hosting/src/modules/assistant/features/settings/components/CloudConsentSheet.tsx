import { Button } from '@design/buttons';
import { Row } from '@design/containers';
import { Sheet } from '@design/overlays';
import { Text } from '@design/typography';

interface CloudConsentSheetProps {
  open: boolean;
  onClose: () => void;
  onAllow: () => void;
  title: string;
  description: string;
  scope: string;
  cancelLabel: string;
  allowLabel: string;
}

/** Separate the data and recipient from the shared account-level permission scope. */
export function CloudConsentSheet({
  open,
  onClose,
  onAllow,
  title,
  description,
  scope,
  cancelLabel,
  allowLabel,
}: CloudConsentSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={title}
      description={description}
      closeLabel={cancelLabel}
      footer={
        <Row justify="end">
          <Button variant="secondary" autoFocus onClick={onClose}>
            {cancelLabel}
          </Button>
          <Button onClick={onAllow}>{allowLabel}</Button>
        </Row>
      }
    >
      <Text variant="small">{scope}</Text>
    </Sheet>
  );
}
