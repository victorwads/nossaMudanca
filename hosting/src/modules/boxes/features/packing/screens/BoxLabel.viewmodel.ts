import { useTranslation } from '@/shared/i18n';
import { setClosed, toLabelSource } from '../models/box';
import { useBoxSession } from '../context/boxSession';

const now = () => new Date().toISOString();

/** Aba Etiqueta: fechar a caixa (normalmente ao etiquetar), prévia e impressão. */
export function useBoxLabelViewModel() {
  const { scoped: t } = useTranslation((translation) => translation.boxes.packing.detail);
  const session = useBoxSession();
  const { box } = session;
  return {
    t,
    title: t.labelTitle,
    sources: [toLabelSource(box)],
    onBoxPrinted: () => session.setLabel(now()),
    closed: !!box.closed,
    closedSummary: box.closed ? t.closedSince(new Date(box.closed.at)) : null,
    setClosed: (closed: boolean) => {
      session.commitBox(setClosed(box, closed, now()));
    },
  };
}
