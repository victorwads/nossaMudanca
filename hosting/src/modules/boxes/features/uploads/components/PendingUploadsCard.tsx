import { AudioClip, AudioList } from '@design/audio';
import { Button } from '@design/buttons';
import { Card, Row, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { PhotoCardList } from '@design/media';
import { Text } from '@design/typography';
import { usePendingUploadsCardViewModel } from './PendingUploadsCard.viewmodel';

/** Configurações: envios guardados no aparelho (fila), para nada ficar escondido. */
export function PendingUploadsCard() {
  const vm = usePendingUploadsCardViewModel();
  if (!vm.visible) return null;
  const actions = (item: { canRetry: boolean; retry: () => void; discard: () => void }) => (
    <Row gap={2}>
      {item.canRetry && (
        <Button variant="secondary" size="small" onClick={item.retry}>
          {vm.t.retry}
        </Button>
      )}
      <Button variant="danger" size="small" onClick={item.discard}>
        {vm.t.discard}
      </Button>
    </Row>
  );
  return (
    <Card>
      <Stack gap={3}>
        <Text variant="strong">{vm.t.settingsTitle}</Text>
        <Text variant="small">{vm.t.settingsHint}</Text>
        {vm.unsaved && <Banner tone="warning">{vm.t.settingsUnsaved}</Banner>}
        {vm.empty && <Text variant="muted">{vm.t.settingsEmpty}</Text>}
        {vm.photos.length > 0 && (
          <PhotoCardList
            label={vm.t.photosLabel}
            photos={vm.photos.map((photo) => ({
              id: photo.id,
              url: photo.previewUrl,
              alt: vm.t.pendingPhotoAlt,
              openLabel: vm.t.pendingPhotoAlt,
              status: photo.status,
              fields: [
                {
                  id: 'where',
                  label: vm.t.whereLabel,
                  value: photo.summary,
                  pendingLabel: vm.t.queued,
                },
              ],
              actions: actions(photo),
            }))}
          />
        )}
        {vm.audios.length > 0 && (
          <AudioList label={vm.t.audiosLabel}>
            {vm.audios.map((audio) => (
              <AudioClip
                key={audio.id}
                title={audio.where}
                meta={audio.when}
                src={audio.previewUrl}
                playerLabel={audio.where}
                transcript={null}
                pendingLabel={vm.t.queued}
                transcriptLabel={vm.t.queued}
                status={audio.status}
                actions={actions(audio)}
              />
            ))}
          </AudioList>
        )}
      </Stack>
    </Card>
  );
}
