import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { TextField } from '@design/forms';
import { FileButton, MediaField, MediaOrigin, PhotoCardList, PhotoView } from '@design/media';
import { Sheet } from '@design/overlays';
import { Text } from '@design/typography';
import { RemoveMediaTextAction } from '../../packing/components/RemoveMediaTextAction';
import { usePhotoSectionViewModel, type PhotoSectionOptions } from './PhotoSection.viewmodel';

/** Galeria de fotos de uma caixa ou de um item, com envio e descrição. */
export function PhotoSection(props: PhotoSectionOptions) {
  const vm = usePhotoSectionViewModel(props);
  if (!vm.available) return <Text variant="small">{vm.t.localUnavailable}</Text>;
  return (
    <Stack gap={3}>
      {vm.locked ? (
        <Banner
          tone="info"
          action={
            props.onReopen && (
              <Button variant="secondary" size="small" onClick={props.onReopen}>
                {vm.t.reopenBox}
              </Button>
            )
          }
        >
          {vm.t.closedHint}
        </Banner>
      ) : (
        <Stack gap={2}>
          <FileButton
            label={vm.t.add}
            onFiles={vm.addFiles}
            capture
            variant="primary"
            size="large"
            block
          />
          <FileButton label={vm.t.addFromGallery} onFiles={vm.addFiles} multiple block />
        </Stack>
      )}
      {vm.error && <Banner tone="error">{vm.error}</Banner>}
      {vm.pending.length > 0 && (
        <PhotoCardList
          label={vm.t.pendingListLabel}
          photos={vm.pending.map((photo) => ({
            ...photo,
            actions: (
              <Row gap={2}>
                {photo.canRetry && (
                  <Button variant="secondary" size="small" onClick={photo.retry}>
                    {vm.retryLabel}
                  </Button>
                )}
                <Button variant="danger" size="small" onClick={photo.discard}>
                  {vm.discardLabel}
                </Button>
              </Row>
            ),
          }))}
        />
      )}
      {vm.status === 'loading' && <Loading label={vm.t.loading} />}
      {vm.status === 'error' && <Banner tone="error">{vm.t.loadError}</Banner>}
      {vm.status === 'ready' && vm.count === 0 && <Text variant="muted">{vm.t.empty}</Text>}
      {vm.cards.length > 0 && (
        <PhotoCardList
          label={vm.t.listLabel}
          photos={vm.cards.map((photo) => ({
            ...photo,
            fields: photo.fields.map(({ clear, clearLabel, clearDescription, ...field }) => ({
              ...field,
              labelAction: clear && (
                <RemoveMediaTextAction
                  label={clearLabel}
                  cancel={vm.t.cancel}
                  description={clearDescription}
                  onRemove={clear}
                />
              ),
            })),
          }))}
        />
      )}
      <Sheet
        open={vm.open !== null}
        onClose={vm.close}
        title={vm.t.sheetTitle}
        closeLabel={vm.t.close}
      >
        {vm.open && (
          <Stack gap={3}>
            <PhotoView url={vm.open.url} alt={vm.open.alt} />
            <TextField
              label={vm.t.description}
              labelAction={
                vm.open.clearDescription && (
                  <RemoveMediaTextAction
                    label={vm.t.clearDescription}
                    cancel={vm.t.cancel}
                    description={vm.t.confirmClearDescription}
                    onRemove={vm.open.clearDescription}
                  />
                )
              }
              placeholder={vm.t.descriptionPlaceholder}
              value={vm.open.description}
              onChange={vm.setDescription}
              hint={vm.open.descriptionSource && <MediaOrigin source={vm.open.descriptionSource} />}
            />
            <MediaField
              label={vm.t.extractedTextLabel}
              value={vm.open.extractedText}
              pendingLabel={vm.t.pending}
              emptyLabel={vm.t.noText}
              source={vm.open.extractedSource}
              labelAction={
                vm.open.clearExtractedText && (
                  <RemoveMediaTextAction
                    label={vm.t.clearExtractedText}
                    cancel={vm.t.cancel}
                    description={vm.t.confirmClearExtractedText}
                    onRemove={vm.open.clearExtractedText}
                  />
                )
              }
            />
            {vm.feedback && <Text variant="small">{vm.feedback}</Text>}
            <Row gap={2}>
              <Button onClick={vm.saveDescription}>{vm.t.saveDescription}</Button>
              <Button variant="danger" onClick={vm.removeOpen}>
                {vm.t.remove}
              </Button>
            </Row>
          </Stack>
        )}
      </Sheet>
    </Stack>
  );
}
