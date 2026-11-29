import type { Translation } from '@wads.dev/i18n-ts';
import type PrintingTranslation from '../features/printing/i18n/base';

export default interface LabelsTranslation extends Translation {
  printing: PrintingTranslation;
}
