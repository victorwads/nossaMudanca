import { ProgressRings } from '@design/feedback';
import { useAiQueueIndicators } from './AiQueueIndicators.viewmodel';

export function AiQueueIndicators() {
  return <ProgressRings items={useAiQueueIndicators()} />;
}
