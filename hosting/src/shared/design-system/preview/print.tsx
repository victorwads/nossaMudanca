import type { ComponentName } from './reference';
import { FragileLabelCard, LabelCard, LabelGallery, PrintSheet, QrBox, QrCode } from '../print';

const matrix = [
  [true, true, true],
  [true, false, true],
  [true, true, true],
];

export function PrintPreview({ name }: { name: ComponentName<'print'> }) {
  switch (name) {
    case 'FragileLabelCard':
      return (
        <FragileLabelCard
          title="FRAGILE"
          titleSizeMm={6}
          note="Contains glass"
          code="CX-001"
          label="Fragile label"
          preview
        />
      );
    case 'LabelCard':
      return (
        <>
          <LabelCard
            code="CX-001"
            category="Kitchen"
            lines={['Cups', 'Plates']}
            qr={matrix}
            qrTitle="Example code"
            preview
            fragile={{ text: 'Fragile', sizeMm: 3 }}
          />
          <LabelCard
            code="CX-001"
            category="Kitchen"
            lines={['Cups']}
            qr={matrix}
            qrTitle="Example code"
          />
        </>
      );
    case 'LabelGallery':
      return (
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
      );
    case 'PrintSheet':
      return (
        <>
          <p>58 × 34 mm · CX-001</p>
          <PrintSheet>
            <LabelCard
              code="CX-001"
              category="Kitchen"
              lines={['Cups']}
              qr={matrix}
              qrTitle="Example code"
            />
          </PrintSheet>
        </>
      );
    case 'QrBox':
      return <QrBox matrix={matrix} title="Example QR box" />;
    case 'QrCode':
      return <QrCode matrix={matrix} title="Example QR code" />;
  }
}
