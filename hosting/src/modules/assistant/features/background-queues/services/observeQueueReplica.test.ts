import { expect, it } from 'vitest';
import { affectsQueue } from './observeQueueReplica';

it('wakes only queues whose sources changed in the active move', () => {
  const box = 'moves/m/boxes/CX-001';
  expect(affectsQueue('moves/m/boxes', 'm', 'photo')).toBe(true);
  expect(affectsQueue(`${box}/items/id/photos`, 'm', 'photo')).toBe(true);
  expect(affectsQueue(`${box}/items/id/photos`, 'm', 'audio')).toBe(false);
  expect(affectsQueue(`${box}/audios`, 'm', 'audio')).toBe(true);
  expect(affectsQueue(`${box}/audios`, 'other', 'audio')).toBe(false);
  expect(affectsQueue(`${box}/audios`, 'm', 'index')).toBe(true);
  expect(affectsQueue('moves/m/plans', 'm', 'index')).toBe(true);
  expect(affectsQueue('moves/m/embeddings', 'm', 'index')).toBe(false);
  expect(affectsQueue('users/u/aiUsage', 'm', 'index')).toBe(false);
});
