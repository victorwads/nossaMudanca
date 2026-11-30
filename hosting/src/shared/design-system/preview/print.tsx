import { FragileLabelCard, LabelCard, LabelGallery, PrintSheet, QrBox, QrCode } from '../print';
import { Stack } from '../containers';

const matrix = [
  [true, true, true],
  [true, false, true],
  [true, true, true],
];

export function PrintPreview() {
  return (
    <Stack>
      <LabelGallery>
        <LabelCard
          code="CX-001"
          category="Kitchen"
          lines={['Cups', 'Plates']}
          qr={matrix}
          qrTitle="Example code"
          preview
          fragile={{ text: 'Fragile', sizeMm: 3 }}
        />
        <FragileLabelCard
          title="FRAGILE"
          titleSizeMm={6}
          note="Contains glass"
          code="CX-001"
          label="Fragile label"
          preview
        />
      </LabelGallery>
      <QrBox matrix={matrix} title="Example QR box" />
      <QrCode matrix={matrix} title="Example QR code" />
      <PrintSheet>
        <LabelCard
          code="CX-001"
          category="Kitchen"
          lines={['Cups']}
          qr={matrix}
          qrTitle="Example code"
        />
      </PrintSheet>
    </Stack>
  );
}
