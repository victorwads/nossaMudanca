import { useTranslation } from '@/shared/i18n';
import { setMediaCount } from '../models/box';
import { useBoxSession } from '../context/boxSession';

/** Aba Fotos: fotos soltas da caixa (as dos itens ficam no detalhe de cada item). */
export function useBoxPhotosViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.photos);
  const session = useBoxSession();
  return {
    title: t.boxTitle(session.box.photoCount),
    hint: t.boxHint,
    target: { boxCode: session.box.code },
    locked: !!session.box.closed,
    setCount: (photoCount: number) => {
      session.replace((box) => setMediaCount(box, { photoCount }, new Date().toISOString()));
    },
  };
}
