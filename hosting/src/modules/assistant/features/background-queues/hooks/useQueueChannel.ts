import { useEffect, useRef } from 'react';

type Message<Progress, Command> =
  { type: 'hello' } | { type: 'progress'; value: Progress } | { type: 'command'; value: Command };

/** Ephemeral updates between tabs already viewing the same authenticated account and move. */
export function useQueueChannel<Progress, Command>(
  name: string | null,
  receive: (
    message: Message<Progress, Command>,
    respond: (message: Message<Progress, Command>) => void,
  ) => void,
) {
  const current = useRef<BroadcastChannel | null>(null);
  const callback = useRef(receive);
  useEffect(() => {
    callback.current = receive;
  }, [receive]);
  useEffect(() => {
    if (!name || typeof BroadcastChannel !== 'function') return;
    const bus = new BroadcastChannel(`nossaMudanca.ai.queues.v1:${name}`);
    current.current = bus;
    const handle = (event: MessageEvent<Message<Progress, Command>>) =>
      callback.current(event.data, (reply) => bus.postMessage(reply));
    bus.addEventListener('message', handle);
    bus.postMessage({ type: 'hello' });
    return () => {
      current.current = null;
      bus.close();
    };
  }, [name]);
  return current;
}
