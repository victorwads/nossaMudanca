import { Section, Stack } from '@design/containers';
import { TextField } from '@design/forms';
import { useTranslation } from '@/shared/i18n';
import type { MoveDetails, MoveLocation } from '../models/move';

export interface MoveDetailsFieldsProps {
  value: MoveDetails;
  onChange: (value: MoveDetails) => void;
  nameError?: string | null;
}

/** Campos de nome, origem e destino da mudança (criação e edição). */
export function MoveDetailsFields({ value, onChange, nameError }: MoveDetailsFieldsProps) {
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  const setLocation = (key: 'origin' | 'destination', patch: Partial<MoveLocation>) => {
    onChange({ ...value, [key]: { ...value[key], ...patch } });
  };
  return (
    <Stack gap={4}>
      <TextField
        label={t.create.name}
        value={value.name}
        onChange={(name) => {
          onChange({ ...value, name });
        }}
        error={nameError ?? null}
      />
      {(['origin', 'destination'] as const).map((key) => (
        <Section
          key={key}
          title={key === 'origin' ? t.details.originTitle : t.details.destinationTitle}
        >
          <TextField
            label={t.details.address}
            placeholder={
              key === 'origin' ? t.details.originPlaceholder : t.details.destinationPlaceholder
            }
            value={value[key].address}
            onChange={(address) => {
              setLocation(key, { address });
            }}
          />
          <TextField
            type="datetime-local"
            label={t.details.scheduledAt}
            value={value[key].scheduledAt}
            onChange={(scheduledAt) => {
              setLocation(key, { scheduledAt });
            }}
          />
        </Section>
      ))}
    </Stack>
  );
}
