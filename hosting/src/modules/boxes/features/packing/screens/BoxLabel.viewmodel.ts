import { useTranslation } from '@/shared/i18n';
import { toLabelSource } from '../models/box';
import { useBoxSession } from '../context/boxSession';

/** Aba Etiqueta: prévia, impressão pelo navegador e Bluetooth. */
export function useBoxLabelViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const { box } = useBoxSession();
  return { title: t.labelTitle, sources: [toLabelSource(box)] };
}
