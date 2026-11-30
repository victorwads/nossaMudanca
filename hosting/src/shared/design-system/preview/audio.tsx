import type { ComponentName } from './reference';
import { useState } from 'react';
import { AudioClip, AudioList, AudioPlayer, HoldToRecordButton } from '../audio';

export function AudioPreview({ name }: { name: ComponentName<'audio'> }) {
  const [recording, setRecording] = useState(false);

  switch (name) {
    case 'AudioClip':
      return (
        <>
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
        </>
      );
    case 'AudioList':
      return (
        <AudioList label="Recordings">
          <AudioPlayer src={null} label="Loading audio" />
        </AudioList>
      );
    case 'AudioPlayer':
      return <AudioPlayer src={null} label="Loading audio" />;
    case 'HoldToRecordButton':
      return (
        <>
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
        </>
      );
  }
}
