import { AudioClip, AudioList, HoldToRecordButton } from '@design/audio';
import { Button } from '@design/buttons';
import { Row, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Text } from '@design/typography';
import { RemoveMediaTextAction } from '../../packing/components/RemoveMediaTextAction';
import { useAudioSectionViewModel, type AudioSectionOptions } from './AudioSection.viewmodel';

/** Gravação de áudios da caixa e a lista com player, transcrição e remoção. */
export function AudioSection(props: AudioSectionOptions) {
  const vm = useAudioSectionViewModel(props);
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
        <HoldToRecordButton
          label={vm.t.holdToRecord}
          hint={vm.hint}
          recording={vm.recording}
          busy={vm.starting}
          elapsed={vm.elapsed}
          level={vm.level}
          levelLabel={vm.t.level}
          onStart={vm.start}
          onStop={vm.stop}
        />
      )}
      {vm.feedback && (
        <Banner tone={vm.feedback.tone}>
          <Stack gap={2}>
            {vm.feedback.text}
            {vm.feedback.retry && (
              <Button variant="secondary" size="small" onClick={vm.retry}>
                {vm.t.retry}
              </Button>
            )}
          </Stack>
        </Banner>
      )}
      {vm.status === 'loading' && <Loading label={vm.t.loading} />}
      {vm.status === 'error' && <Banner tone="error">{vm.t.loadError}</Banner>}
      {vm.status === 'ready' && vm.count === 0 && <Text variant="muted">{vm.t.empty}</Text>}
      {vm.count > 0 && (
        <AudioList label={vm.t.listLabel}>
          {vm.pending.map((clip) => (
            <AudioClip
              key={clip.id}
              title={clip.title}
              meta={clip.meta}
              src={clip.src}
              playerLabel={clip.playerLabel}
              transcript={null}
              pendingLabel={vm.t.pending}
              transcriptLabel={vm.t.transcriptLabel}
              status={clip.status}
              actions={
                <Row gap={2}>
                  {clip.canRetry && (
                    <Button variant="secondary" size="small" onClick={clip.retry}>
                      {vm.retryLabel}
                    </Button>
                  )}
                  <Button variant="danger" size="small" onClick={clip.discard}>
                    {vm.discardLabel}
                  </Button>
                </Row>
              }
            />
          ))}
          {vm.clips.map((clip) => (
            <AudioClip
              key={clip.id}
              title={clip.title}
              meta={clip.meta}
              src={clip.src}
              playerLabel={clip.playerLabel}
              transcript={clip.transcript}
              pendingLabel={vm.t.pending}
              transcriptLabel={vm.t.transcriptLabel}
              transcriptSource={clip.transcriptSource}
              transcriptEmptyLabel={vm.t.noSpeech}
              transcriptAction={
                clip.clearTranscript && (
                  <RemoveMediaTextAction
                    label={vm.t.clearTranscript}
                    cancel={vm.t.cancel}
                    description={vm.t.confirmClearTranscript}
                    onRemove={clip.clearTranscript}
                  />
                )
              }
              actions={
                <Button variant="danger" size="small" onClick={clip.remove}>
                  {vm.t.remove}
                </Button>
              }
            />
          ))}
        </AudioList>
      )}
    </Stack>
  );
}
