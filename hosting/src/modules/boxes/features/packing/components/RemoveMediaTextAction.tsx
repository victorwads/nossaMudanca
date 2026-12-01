import { useState } from 'react';
import { Button } from '@design/buttons';
import { Row } from '@design/containers';
import { Sheet } from '@design/overlays';
import { Icon } from '@design/typography';

export function RemoveMediaTextAction({
  label,
  cancel,
  description,
  onRemove,
}: {
  label: string;
  cancel: string;
  description: string;
  onRemove: () => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        accessibleLabel={label}
        tooltip={label}
        onClick={() => setOpen(true)}
      >
        <Icon name="x" />
      </Button>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title={label}
        closeLabel={cancel}
        description={description}
        footer={
          <Row justify="end">
            <Button variant="secondary" autoFocus onClick={() => setOpen(false)}>
              {cancel}
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                setOpen(false);
                onRemove();
              }}
            >
              {label}
            </Button>
          </Row>
        }
      >
        {null}
      </Sheet>
    </>
  );
}
