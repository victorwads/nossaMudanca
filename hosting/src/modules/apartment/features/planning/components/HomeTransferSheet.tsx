import { Button } from '@design/buttons';
import { Collapsible, Stack, StatStrip } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { FileButton, SelectField } from '@design/forms';
import { Sheet } from '@design/overlays';
import { Text } from '@design/typography';
import type { useHomeTransferViewModel } from '../screens/HomeTransfer.viewmodel';

export function HomeTransferSheet({
  vm,
  title,
  closeLabel,
}: {
  vm: ReturnType<typeof useHomeTransferViewModel>;
  title: string;
  closeLabel: string;
}) {
  const { t, preview, phase } = vm;
  return (
    <Sheet
      open={vm.open}
      onClose={vm.closeDialog}
      title={preview ? t.preview : title}
      closeLabel={closeLabel}
      busy={!!phase}
    >
      <Stack gap={3}>
        {!preview ? (
          <Stack gap={3}>
            <Text>{t.description}</Text>
            <FileButton
              multiple
              accept=".json,.home,application/json"
              variant="primary"
              disabled={!!phase}
              onSelect={vm.choose}
              drop={{ label: t.drop, onError: vm.dropError }}
            >
              {t.files}
            </FileButton>
            <Collapsible title={t.looseTitle}>
              <Stack gap={2}>
                <Text variant="muted">{t.looseHint}</Text>
                <FileButton
                  multiple
                  accept=".json,.home,application/json"
                  disabled={!!phase}
                  onSelect={vm.choose}
                >
                  {t.looseFiles}
                </FileButton>
                <FileButton multiple directory disabled={!!phase} onSelect={vm.choose}>
                  {t.folder}
                </FileButton>
              </Stack>
            </Collapsible>
          </Stack>
        ) : (
          <Stack gap={2}>
            <Text variant="strong">{vm.planName ?? t.modelsOnly}</Text>
            <StatStrip label={t.preview} items={preview.items} />
            {preview.ignored && <Text variant="small">{preview.ignored}</Text>}
            {preview.missing && <Banner tone="warning">{preview.missing}</Banner>}
            {vm.conflicts.length > 0 && (
              <Stack gap={2}>
                <SelectField
                  label={t.conflictPolicy}
                  value={vm.selection}
                  options={[
                    { value: 'keep', label: t.keep },
                    { value: 'replace', label: t.replace },
                  ]}
                  onChange={vm.setSelection}
                  disabled={!!phase}
                />
                <Collapsible title={t.conflictTitle(vm.conflicts.length)}>
                  <Stack gap={1}>
                    {vm.conflicts.map(({ id, name }) => (
                      <Text key={id} variant="small">
                        {t.modelConflict(name, id)}
                      </Text>
                    ))}
                  </Stack>
                </Collapsible>
              </Stack>
            )}
            {vm.replacement && <Banner tone="warning">{vm.replacement}</Banner>}
            <Button disabled={!!phase} onClick={vm.confirm}>
              {vm.confirmLabel}
            </Button>
            <Button variant="ghost" disabled={!!phase} onClick={vm.reset}>
              {t.changeFiles}
            </Button>
          </Stack>
        )}
        {phase && <Loading label={phase === 'reading' ? t.reading : t.working} />}
        {vm.errors.length > 0 && (
          <Banner tone="error">
            <Stack gap={1}>
              <Text variant="strong">{t.errors}</Text>
              {[...new Set(vm.errors)].slice(0, 20).map((error) => (
                <Text key={error} variant="small">
                  {error}
                </Text>
              ))}
            </Stack>
          </Banner>
        )}
      </Stack>
    </Sheet>
  );
}
