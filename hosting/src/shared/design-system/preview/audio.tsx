import { useState } from 'react';
import { AudioClip, AudioList, AudioPlayer, HoldToRecordButton } from '../audio';
import { Stack } from '../containers';

export function AudioPreview() {
  const [recording, setRecording] = useState(false);
  return (
    <Stack>
      <HoldToRecordButton
        label="Hold to record"
        hint="Hold to record"
        recording={recording}
        elapsed="0:07"
        level={recording ? 0.5 : 0}
        levelLabel="Input level"
        onStart={() => setRecording(true)}
        onStop={() => setRecording(false)}
      />
      <HoldToRecordButton
        label="Microphone unavailable"
        hint="Unavailable"
        recording={false}
        disabled
        elapsed="0:00"
        level={0}
        levelLabel="Input level"
        onStart={() => setRecording(true)}
        onStop={() => setRecording(false)}
      />
      <AudioPlayer src={null} label="Loading audio" />
      <AudioList label="Recordings">
        <AudioClip
          title="Packing notes"
          meta="0:07"
          src={null}
          playerLabel="Loading recording"
          transcript="The books are packed."
          transcriptLabel="Transcript"
          pendingLabel="Pending"
          transcriptSource="AI"
        />
        <AudioClip
          title="New recording"
          meta="0:03"
          src={null}
          playerLabel="Loading recording"
          transcript={null}
          transcriptLabel="Transcript"
          pendingLabel="Pending"
          status={{ label: 'Uploading', tone: 'info' }}
        />
      </AudioList>
    </Stack>
  );
}
