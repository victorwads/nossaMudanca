import { useState } from 'react';
import { Button } from '../buttons';
import {
  ChatBubble,
  ChatComposer,
  ChatErrorActions,
  ChatLayout,
  ChatMessageList,
  QuickReplies,
  ToolCallCard,
  TypingIndicator,
} from '../chat';

export function ChatPreview() {
  const [value, setValue] = useState('');
  return (
    <ChatLayout
      composer={
        <ChatComposer
          label="Message"
          placeholder="Type a message"
          value={value}
          onChange={setValue}
          onSubmit={() => setValue('')}
          sendLabel="Send"
        />
      }
    >
      <ChatMessageList label="Example conversation">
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
        <ToolCallCard
          title="List boxes"
          name="list_boxes"
          status="done"
          statusLabel="Done"
          argsLabel="Arguments"
          args="{}"
          resultLabel="Result"
          result={'{ "count": 3 }'}
        />
        <ToolCallCard
          title="Confirm update"
          name="update_box"
          status="awaiting"
          statusLabel="Waiting"
          argsLabel="Arguments"
          args="{}"
          resultLabel="Result"
          result={null}
          actions={<Button>Confirm</Button>}
        />
        <TypingIndicator label="Assistant is typing" />
        <QuickReplies
          label="Suggestions"
          items={[
            { id: 'packing', label: 'Packing tips' },
            { id: 'boxes', label: 'Show boxes' },
          ]}
          onSelect={setValue}
        />
      </ChatMessageList>
    </ChatLayout>
  );
}
