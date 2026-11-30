import { useState } from 'react';
import { Button } from '../buttons';
import { Sheet } from '../overlays';
import { Text } from '../typography';

export function OverlaysPreview() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Open sheet</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Example sheet" closeLabel="Close">
        <Text>Review the details before continuing.</Text>
        <Button onClick={() => setOpen(false)}>Done</Button>
      </Sheet>
    </>
  );
}
