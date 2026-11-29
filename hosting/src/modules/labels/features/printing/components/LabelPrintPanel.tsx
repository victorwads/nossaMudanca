import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { QuantityStepper, RangeField } from '@design/forms';
import { LabelCard, LabelGallery, PrintSheet } from '@design/print';
import { Text } from '@design/typography';
import type { LabelSource } from '../models/label';
import { useLabelPrinting } from '../hooks/useLabelPrinting';

export interface LabelPrintPanelProps {
  sources: readonly LabelSource[];
  /** Quantas etiquetas aparecem na prévia (todas são impressas). */
  previewLimit?: number;
}

/** Prévia + ações de impressão. Pode ser usada por qualquer módulo que produza etiquetas. */
export function LabelPrintPanel({ sources, previewLimit = 1 }: LabelPrintPanelProps) {
  const vm = useLabelPrinting(sources);
  if (vm.count === 0) return <Text variant="muted">{vm.t.empty}</Text>;
  const preview = vm.labels.slice(0, previewLimit);
  const hidden = vm.count - preview.length;
  const { bluetooth } = vm;

  return (
    <Stack gap={3}>
      <LabelGallery>
        {preview.map((label) => (
          <LabelCard
            key={label.key}
            preview
            {...label.text}
            qr={label.qr}
            qrTitle={label.qrTitle}
          />
        ))}
      </LabelGallery>
      {preview.length > 0 && hidden > 0 && (
        <Text variant="small">{vm.t.previewHidden(hidden)}</Text>
      )}
      <Row gap={2}>
        <Button onClick={vm.printWithBrowser}>{vm.t.print(vm.total)}</Button>
        {bluetooth.supported && !bluetooth.connected && (
          <Button variant="secondary" onClick={bluetooth.connect} disabled={bluetooth.busy}>
            {bluetooth.phase === 'connecting' ? vm.t.bluetoothConnecting : vm.t.bluetoothConnect}
          </Button>
        )}
        {bluetooth.connected && (
          <>
            <Button variant="secondary" onClick={bluetooth.print} disabled={bluetooth.busy}>
              {bluetooth.phase === 'printing'
                ? vm.t.bluetoothPrinting(Math.max(1, bluetooth.current), bluetooth.total)
                : vm.t.bluetoothPrint(vm.total)}
            </Button>
            <Button variant="ghost" onClick={bluetooth.disconnect} disabled={bluetooth.busy}>
              {vm.t.bluetoothDisconnect}
            </Button>
          </>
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
        />
        <Text variant="small">{vm.t.copiesHint(vm.count, vm.total)}</Text>
      </Row>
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
      {bluetooth.connected && (
        <Text variant="small">{vm.t.bluetoothConnected(bluetooth.deviceName)}</Text>
      )}
      {bluetooth.feedbackText && (
        <Banner tone={bluetooth.feedbackIsError ? 'error' : 'info'}>
          {bluetooth.feedbackText}
        </Banner>
      )}
      <PrintSheet>
        {vm.sheet.map((label) => (
          <LabelCard key={label.key} {...label.text} qr={label.qr} qrTitle={label.qrTitle} />
        ))}
      </PrintSheet>
    </Stack>
  );
}
