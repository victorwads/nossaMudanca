import type { ComponentName } from './reference';
import { useState } from 'react';
import { Button } from '../buttons';
import {
  ChatAutoRead,
  ChatClosedNotice,
  ChatMicrophone,
  ChatReadAloud,
  ChatVoiceFeedback,
  ChatOptions,
  ChatVoiceOptions,
  ChatBubble,
  ChatComposer,
  ChatComposerToolbar,
  ChatUsageRing,
  ChatMediaCard,
  ChatPhotoGallery,
  ChatMarkdown,
  ChatMediaList,
  ChatEntityCards,
  ChatReferences,
  ChatErrorActions,
  ChatLayout,
  ChatMessageList,
  QuickReplies,
  ToolActivityGroup,
  ToolActivityRow,
  TypingIndicator,
} from '../chat';

export function ChatPreview({ name }: { name: ComponentName<'chat'> }) {
  const [value, setValue] = useState('');

  const [active, setActive] = useState(false);
  switch (name) {
    case 'ChatAutoRead':
      return (
        <ChatAutoRead
          label="Read replies automatically"
          enabled={active}
          onToggle={() => setActive(!active)}
        />
      );
    case 'ChatReadAloud':
      return (
        <ChatReadAloud
          readLabel="Read aloud"
          stopLabel="Stop reading"
          playing={active}
          onToggle={() => setActive(!active)}
        />
      );
    case 'ChatOptions':
      return (
        <ChatOptions label="Options" title="Assistant options" closeLabel="Close">
          Chat preferences
        </ChatOptions>
      );
    case 'ChatUsageRing':
      return (
        <ChatUsageRing
          label="Conversation token usage"
          value={12340}
          max={128000}
          total="12,340 / 128,000 tokens"
          details={[
            { label: 'Input', value: '12,000' },
            { label: 'Output', value: '340' },
            { label: 'Cached input', value: '2,000' },
          ]}
          warning={false}
          nearLabel="Nearing the limit"
        />
      );
    case 'ChatComposerToolbar':
      return (
        <ChatComposerToolbar notice="AI can make mistakes.">
          <ChatOptions
            variant="selector"
            label="In the cloud"
            title="Next model"
            closeLabel="Close"
          >
            Select a model.
          </ChatOptions>
          <ChatOptions label="Options" title="Assistant options" closeLabel="Close">
            Chat preferences
          </ChatOptions>
        </ChatComposerToolbar>
      );
    case 'ChatVoiceOptions':
      return (
        <ChatVoiceOptions
          label="Brazilian Portuguese voice"
          triggerLabel="Voice settings"
          closeLabel="Close"
          value={value}
          onChange={setValue}
          options={[
            { value: '', label: 'Automatic' },
            { value: 'system', label: 'System voice' },
          ]}
        />
      );
    case 'ChatVoiceFeedback':
      return (
        <ChatVoiceFeedback
          active
          status="Recording… Release to send or drag away to cancel."
          partial="Where are the plates?"
        />
      );
    case 'ChatMicrophone':
      return (
        <>
          <ChatMicrophone
            label="Hold to speak"
            active={active}
            onStart={() => {
              setActive(true);
              setValue('Listening…');
            }}
            onRelease={() => {
              setActive(false);
              setValue('Released');
            }}
            onCancel={() => {
              setActive(false);
              setValue('Canceled');
            }}
            onHint={() => setValue('Hold to speak')}
          />
          <ChatVoiceFeedback active={active} status={value} partial="" />
        </>
      );
    case 'ChatBubble':
      return (
        <>
          <ChatBubble role="user" author="You">
            Where are my boxes?
          </ChatBubble>
          <ChatBubble role="assistant" author="Assistant" source="Inventory">
            Your boxes are ready.
          </ChatBubble>
          <ChatBubble role="assistant" author="Assistant" tone="error">
            Unable to load the inventory.
            <ChatErrorActions items={[{ label: 'Help', url: 'https://example.com/help' }]} />
          </ChatBubble>
        </>
      );
    case 'ChatComposer':
      return (
        <ChatComposer
          label="Message"
          placeholder="Type a message"
          value={value}
          onChange={setValue}
          onSubmit={() => setValue('')}
          sendLabel="Send"
        />
      );
    case 'ChatReferences':
      return (
        <ChatReferences label="References" count={1}>
          <ChatEntityCards
            label="Move shortcuts"
            items={[{ to: '/boxes/CX-001', label: 'CX-001 · Kitchen', icon: 'box' }]}
          />
        </ChatReferences>
      );
    case 'ChatEntityCards':
      return (
        <ChatEntityCards
          label="Materials"
          items={[
            {
              to: '/home/catalog?material=brushed-steel',
              label: 'Brushed steel',
              typeLabel: 'Material',
              icon: 'layers',
            },
            {
              to: '/home/catalog?material=chrome',
              label: 'Chrome',
              typeLabel: 'Material',
              icon: 'layers',
            },
          ]}
        />
      );
    case 'ChatMarkdown':
      return <ChatMarkdown text="**Box CX-001** · *Kitchen*" />;
    case 'ChatPhotoGallery':
      return (
        <ChatPhotoGallery
          photos={[
            {
              id: 'sample',
              src: '/materials/swatches/wood.webp',
              caption: 'Sample',
              description: 'Wood grain',
              ocr: '',
              loading: false,
              links: [{ to: '/boxes/CX-001', label: 'Open box CX-001' }],
            },
          ]}
          labels={{
            gallery: 'Photo gallery',
            details: 'Details',
            previous: 'Previous photo',
            next: 'Next photo',
            close: 'Close viewer',
            description: 'Description',
            ocr: 'Text in photo',
            noDescription: 'No description.',
            noOcr: 'No text.',
            loading: 'Loading…',
            unavailable: 'Unavailable',
            position: (n, total) => `${n} / ${total}`,
          }}
        />
      );
    case 'ChatMediaCard':
      return (
        <ChatMediaCard
          kind="photo"
          label="Photo"
          origin="CX-012 · Kitchen"
          caption="Packing material"
          src="/materials/cardboard.webp"
          sourcePath="/boxes/CX-012"
          featured
          links={[{ to: '/boxes/CX-012', label: 'Go to box' }]}
        />
      );
    case 'ChatMediaList':
      return (
        <ChatMediaList>
          <ChatMediaCard
            kind="photo"
            label="Photo"
            origin="CX-012 · Kitchen"
            text="Packing material"
            src="/materials/cardboard.webp"
            sourcePath="/boxes/CX-012/photos"
          />
          <ChatMediaCard
            kind="audio"
            label="Audio"
            origin="CX-014"
            src={null}
            text="The plates are wrapped in bubble wrap."
            notice="Recording unavailable"
            sourcePath="/boxes/CX-014/audios"
          />
        </ChatMediaList>
      );
    case 'ChatErrorActions':
      return <ChatErrorActions items={[{ label: 'Help', url: 'https://example.com/help' }]} />;
    case 'ChatLayout':
      return (
        <ChatLayout
          composer={
            <ChatComposer
              label="Message"
              placeholder="Message"
              value={value}
              onChange={setValue}
              onSubmit={() => setValue('')}
              sendLabel="Send"
            />
          }
        >
          <ChatBubble author="Alex" role="user">
            Hello!
          </ChatBubble>
        </ChatLayout>
      );
    case 'ChatMessageList':
      return (
        <ChatMessageList label="Messages">
          <ChatBubble author="Alex" role="user">
            Hello!
          </ChatBubble>
        </ChatMessageList>
      );
    case 'QuickReplies':
      return (
        <>
          <QuickReplies
            label="Suggestions"
            items={[
              { id: 'packing', label: 'Packing tips' },
              { id: 'boxes', label: 'Show boxes' },
            ]}
            onSelect={setValue}
          />
          <output>{value}</output>
        </>
      );
    case 'ToolActivityGroup':
      return (
        <ToolActivityGroup title="12 actions" summary="3 boxes found">
          <ToolActivityRow
            icon="box"
            duration="235 ms"
            title="Searching boxes"
            name="boxes_search"
            status="done"
            statusLabel="Done"
            argsLabel="Arguments"
            args="{}"
            resultLabel="Result"
            result={null}
          />
        </ToolActivityGroup>
      );
    case 'ToolActivityRow':
      return (
        <>
          <ToolActivityRow
            icon="package"
            duration="235 ms"
            title="Listing boxes"
            summary="3 boxes · 2 photos · 1 recording"
            name="list_boxes"
            status="done"
            statusLabel="Done"
            argsLabel="Arguments"
            args="{}"
            resultLabel="Result"
            result={'{ "count": 3 }'}
          />
          <ToolActivityRow
            icon="package"
            duration={null}
            title="Updating the box"
            name="update_box"
            status="awaiting"
            statusLabel="Waiting"
            argsLabel="Arguments"
            args="{}"
            resultLabel="Result"
            result={null}
            actions={<Button disabled>Confirm</Button>}
          />
        </>
      );
    case 'ChatClosedNotice':
      return (
        <ChatClosedNotice action={<Button size="small">New conversation</Button>}>
          Old conversation, it can't be continued
        </ChatClosedNotice>
      );
    case 'TypingIndicator':
      return <TypingIndicator label="Assistant is typing" />;
  }
}
