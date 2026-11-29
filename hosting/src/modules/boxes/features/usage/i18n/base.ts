import type { Translation } from '@wads.dev/i18n-ts';

export default interface UsageTranslation extends Translation {
  title: string;
  loading: string;
  error: string;
  photos: (count: number, megabytes: string) => string;
  audios: (count: number, megabytes: string) => string;
  total: (megabytes: string) => string;
  estimatedNote: (count: number) => string;
  notCountedNote: (count: number) => string;
}
