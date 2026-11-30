import type { ComponentName } from './reference';
import { useState } from 'react';
import { Button } from '../buttons';
import {
  ChatBubble,
  ChatComposer,
  ChatErrorActions,
  ChatLayout,
  ChatMessageList,
  QuickReplies,
  ToolActivityRow,
  TypingIndicator,
} from '../chat';

export function ChatPreview({ name }: { name: ComponentName<'chat'> }) {
  const [value, setValue] = useState('');

  switch (name) {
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
    case 'ToolActivityRow':
      return (
        <>
          <ToolActivityRow
            icon="package"
            duration="235 ms"
            title="Listing boxes"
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
    case 'TypingIndicator':
      return <TypingIndicator label="Assistant is typing" />;
  }
}
