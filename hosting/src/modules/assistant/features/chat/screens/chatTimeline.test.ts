import { describe, expect, it } from 'vitest';
import type { ChatEntry } from '../models/chatEntry';
import type { ChatPresentationItem } from '../models/chatPresentation';
import { chatTimeline } from './chatTimeline';

const box = (id: string): ChatPresentationItem => ({
  kind: 'entity',
  ref: { entity: { type: 'box', id } },
});
const tool = (
  id: string,
  name: string,
  extra: Partial<Extract<ChatEntry, { kind: 'tool' }>> = {},
): ChatEntry => ({
  id,
  kind: 'tool',
  callId: id,
  name,
  result: null,
  args: {},
  status: 'done',
  ...extra,
});
const ask: ChatEntry = { kind: 'user', id: 'q', text: 'Where are the samples?' };
const reply: ChatEntry = { kind: 'assistant', id: 'a', text: 'In box CX-001.' };

describe('chatTimeline', () => {
  it('leaves data tools in place and groups only selected items before the reply, in selection order', () => {
    const first = box('CX-001');
    const second = box('CX-002');
    const search = tool('search', 'boxes_search', {
      entities: [{ entity: { type: 'box', id: 'CX-099' } }],
    });
    const show = tool('s1', 'ui_show', { args: { display: 'references' }, presentation: [first] });
    const showMore = tool('s2', 'ui_show', {
      args: { display: 'references' },
      presentation: [second],
    });
    expect(chatTimeline([ask, show, search, showMore, reply])).toEqual([
      ask,
      { id: 's1', kind: 'tool-group', actions: [show, search, showMore], boxes: 0 },
      { id: 'references-s1', kind: 'references', items: [first, second] },
      reply,
    ]);
  });
  it('embeds a chosen highlight between paragraphs and keeps navigation separate', () => {
    const items = [box('CX-026')];
    const show = tool('show', 'ui_show', { args: { display: 'inline' }, presentation: items });
    const ref = tool('link', 'ui_show', { args: { display: 'references' }, presentation: items });
    const text = { ...reply, text: 'Veja a caixa.\n\nAbra para conferir.' };
    expect(chatTimeline([ask, ref, show, text])).toEqual([
      ask,
      { kind: 'tool-group', id: 'link', actions: [ref, show], boxes: 0 },
      { kind: 'references', id: 'references-link', items },
      { ...text, highlight: { before: 'Veja a caixa.', after: 'Abra para conferir.', items } },
    ]);
    expect(chatTimeline([ask, show])).toEqual([
      ask,
      show,
      { id: 'references-show', kind: 'references', items },
    ]);
  });
  it('groups legacy explicit media and entities with the reply', () => {
    const photo = { kind: 'photo', path: 'moves/m/boxes/CX-001/photos/p' } as const;
    const audio = { kind: 'audio', path: 'moves/m/boxes/CX-001/audios/a' } as const;
    const entity = { entity: { type: 'box' as const, id: 'CX-001' } };
    const entries = [
      ask,
      tool('photo', 'assistant_show_image', { media: [photo] }),
      tool('audio', 'assistant_show_audio', { media: [audio] }),
      tool('entity', 'assistant_show_entities', { entities: [entity] }),
      reply,
    ];
    expect(chatTimeline(entries)).toEqual([
      ask,
      { id: 'photo', kind: 'tool-group', actions: entries.slice(1, 4), boxes: 0 },
      {
        id: 'references-photo',
        kind: 'references',
        items: [
          { kind: 'media', ref: photo },
          { kind: 'media', ref: audio },
          { kind: 'entity', ref: entity },
        ],
      },
      reply,
    ]);
  });
  it('keeps references without a reply and never moves them to a later turn', () => {
    const item = box('CX-001');
    const selection = tool('s', 'ui_show', { presentation: [item] });
    const pending = tool('p', 'ui_show', { status: 'running' });
    const error: ChatEntry = { id: 'e', kind: 'error', text: 'Stopped.' };
    const refs = { id: 'references-s', kind: 'references', items: [item] };
    expect(chatTimeline([ask, selection, pending])).toEqual([ask, selection, pending, refs]);
    expect(chatTimeline([ask, selection, error, ask, reply])).toEqual([
      ask,
      selection,
      refs,
      error,
      ask,
      reply,
    ]);
  });
});

it('collapses completed actions and keeps an outstanding approval outside the group', () => {
  const search = tool('first', 'boxes_search', {
    result: JSON.stringify({
      result: { hits: [{ boxCode: 'CR-001' }, { boxCode: 'CX-007' }, { boxCode: 'CR-001' }] },
    }),
  });
  const details = tool('second', 'boxes_get_box');
  const waiting = tool('third', 'boxes_remove_item', { status: 'awaiting' });
  expect(chatTimeline([ask, search, details, waiting])).toEqual([
    ask,
    { id: 'first', kind: 'tool-group', actions: [search, details], boxes: 2 },
    waiting,
  ]);
});

it('shows ui_show evidence inline by default', () => {
  const items = [box('CR-001')];
  expect(chatTimeline([ask, tool('show', 'ui_show', { presentation: items }), reply])).toEqual([
    ask,
    tool('show', 'ui_show', { presentation: items }),
    { ...reply, highlight: { before: reply.text, after: '', items } },
  ]);
});
