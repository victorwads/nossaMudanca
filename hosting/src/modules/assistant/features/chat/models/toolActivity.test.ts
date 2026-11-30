import { expect, it } from 'vitest';
import { toolActivity } from './toolActivity';

it('labels current, historical and unknown calls without leaking a technical ID into the row', () => {
  expect(toolActivity('move_get_overview', 'pt', 'Outra atividade')).toEqual(
    toolActivity('move_get', 'pt', 'Outra atividade'),
  );
  expect(toolActivity('boxes_search', 'en', 'Assistant activity')).toEqual({
    icon: 'search',
    title: 'Searching boxes',
  });
  expect(toolActivity('removed_tool', 'en', 'Assistant activity')).toEqual({
    icon: 'wrench',
    title: 'Assistant activity',
  });
});
