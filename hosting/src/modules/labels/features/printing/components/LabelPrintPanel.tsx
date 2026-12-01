import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { QuantityStepper, RangeField } from '@design/forms';
import { Sheet } from '@design/overlays';
import { FragileLabelCard, LabelCard, LabelGallery, PrintSheet } from '@design/print';
import { Text } from '@design/typography';
import type { LabelSource } from '../models/label';
import { useLabelPrinting, type RenderedLabel } from '../hooks/useLabelPrinting';

/** Etiqueta da caixa ou etiqueta FRÁGIL, na prévia ou na folha de impressão. */
function PrintedLabel({ label, preview = false }: { label: RenderedLabel; preview?: boolean }) {
  if (label.kind === 'fragile') {
    return (
      <FragileLabelCard
        preview={preview}
        title={label.text.title}
        titleSizeMm={label.titleSizeMm}
        note={label.text.note}
        code={label.text.code}
        label={label.label}
      />
    );
  }
  return (
    <LabelCard
      preview={preview}
      {...label.text}
      qr={label.qr}
      qrTitle={label.qrTitle}
      fragile={label.fragileBadge}
    />
  );
}

export interface LabelPrintPanelProps {
  sources: readonly LabelSource[];
  /** Quantas etiquetas aparecem na prévia (todas são impressas). */
  previewLimit?: number;
  /** Código cuja etiqueta normal foi enviada com sucesso à PD01. */
  onBoxPrinted?: (code: string) => void;
}

/** Prévia + ações de impressão. Pode ser usada por qualquer módulo que produza etiquetas. */
export function LabelPrintPanel({ sources, previewLimit = 1, onBoxPrinted }: LabelPrintPanelProps) {
  const vm = useLabelPrinting(sources, onBoxPrinted);
  if (vm.count === 0) return <Text variant="muted">{vm.t.empty}</Text>;
  const preview = vm.preview(previewLimit);
  const hidden = vm.count - Math.min(previewLimit, vm.count);
  const { bluetooth } = vm;

  return (
    <Stack gap={3}>
      <LabelGallery>
        {preview.map((label) => (
          <PrintedLabel key={label.key} label={label} preview />
        ))}
      </LabelGallery>
      {preview.length > 0 && hidden > 0 && (
        <Text variant="small">{vm.t.previewHidden(hidden)}</Text>
      )}
      <Row gap={2}>
        <Button onClick={vm.printWithBrowser}>{vm.t.print(vm.total)}</Button>
        {bluetooth.supported && (
          <Button variant="secondary" onClick={bluetooth.print} disabled={bluetooth.busy}>
            {vm.t.bluetoothPrint(vm.total)}
          </Button>
        )}
        {bluetooth.connected && (
          <Button variant="ghost" onClick={bluetooth.disconnect}>
            {vm.t.bluetoothDisconnect}
          </Button>
        )}
      </Row>
      <Row gap={2}>
        <Text variant="small">{vm.t.copiesLabel}</Text>
        <QuantityStepper
          value={vm.copies.value}
          onDecrease={vm.copies.decrease}
          onIncrease={vm.copies.increase}
          decreaseLabel={vm.t.copiesDecrease}
          increaseLabel={vm.t.copiesIncrease}
          decreaseDisabled={!vm.copies.canDecrease}
          increaseDisabled={!vm.copies.canIncrease}
        />
        <Text variant="small">
          {vm.copies.value === 0
            ? vm.t.onlyFragileHint(vm.total)
            : vm.t.copiesHint(vm.count, vm.total)}
        </Text>
      </Row>
      {vm.fragileCopies && (
        <Row gap={2}>
          <Text variant="small">{vm.t.fragileCopiesLabel}</Text>
          <QuantityStepper
            value={vm.fragileCopies.value}
            onDecrease={vm.fragileCopies.decrease}
            onIncrease={vm.fragileCopies.increase}
            decreaseLabel={vm.t.fragileCopiesDecrease}
            increaseLabel={vm.t.fragileCopiesIncrease}
            decreaseDisabled={!vm.fragileCopies.canDecrease}
            increaseDisabled={!vm.fragileCopies.canIncrease}
          />
          <Text variant="small">{vm.t.fragileCopiesHint(vm.fragileCopies.boxes)}</Text>
        </Row>
      )}
      <Row gap={2}>
        <Text variant="small">{vm.t.orientationLabel}</Text>
        {vm.orientations.map((option) => (
          <Button
            key={option.value}
            size="small"
            variant={option.selected ? 'primary' : 'secondary'}
            onClick={() => vm.setOrientation(option.value)}
            disabled={bluetooth.busy}
            accessibleLabel={vm.t.orientationOption(option.label, option.selected)}
          >
            {option.label}
          </Button>
        ))}
      </Row>
      {bluetooth.supported && (
        <RangeField
          label={vm.t.energyLabel}
          value={bluetooth.energy}
          min={bluetooth.energyRange.min}
          max={bluetooth.energyRange.max}
          step={bluetooth.energyRange.step}
          valueText={bluetooth.energyText}
          onChange={bluetooth.setEnergy}
          disabled={bluetooth.busy}
        />
      )}
      {bluetooth.supported && bluetooth.deviceName && (
        <Text variant="small">{vm.t.bluetoothPrinterName(bluetooth.deviceName)}</Text>
      )}
      <Sheet
        open={bluetooth.busy}
        onClose={bluetooth.cancel}
        title={vm.t.bluetoothOverlayTitle}
        closeLabel={vm.t.bluetoothCancel}
      >
        <Stack gap={3}>
          <Text>
            {bluetooth.phase === 'connecting'
              ? vm.t.bluetoothConnecting
              : vm.t.bluetoothPrinting(Math.max(1, bluetooth.current), bluetooth.total)}
          </Text>
          {bluetooth.phase === 'printing' && (
            <Text variant="small">{vm.t.bluetoothProgress(bluetooth.progress)}</Text>
          )}
          {bluetooth.deviceName && (
            <Text variant="small">{vm.t.bluetoothPrinterName(bluetooth.deviceName)}</Text>
          )}
          <Button variant="danger" block onClick={bluetooth.cancel}>
            {vm.t.bluetoothCancel}
          </Button>
        </Stack>
      </Sheet>
      {bluetooth.feedbackText && (
        <Banner tone={bluetooth.feedbackIsError ? 'error' : 'info'}>
          {bluetooth.feedbackText}
        </Banner>
      )}
      <PrintSheet>
        {vm.sheet.map((label) => (
          <PrintedLabel key={label.key} label={label} />
        ))}
      </PrintSheet>
    </Stack>
  );
}
