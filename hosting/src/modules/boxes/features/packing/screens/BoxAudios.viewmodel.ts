import { useTranslation } from '@/shared/i18n';
import { setMediaCount } from '../models/box';
import { useBoxSession } from '../context/boxSession';

/** Aba Áudios: recados gravados sobre o conteúdo da caixa. */
export function useBoxAudiosViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.audios);
  const session = useBoxSession();
  return {
    title: t.boxTitle(session.box.audioCount),
    hint: t.boxHint,
    boxCode: session.box.code,
    locked: !!session.box.closed,
    setCount: (audioCount: number) => {
      session.replace((box) => setMediaCount(box, { audioCount }, new Date().toISOString()));
    },
  };
}
