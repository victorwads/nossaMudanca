import { Outlet } from 'react-router';
import { Button } from '@design/buttons';
import { Banner, Loading } from '@design/feedback';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import { CreateMovePage } from '../screens/CreateMove.page';

/** Elemento de rota: libera as rotas filhas somente com uma mudança selecionada. */
export function RequireMove() {
  const { status, current, reload } = useMoves();
  const { scoped: t } = useTranslation((translation) => translation.moves.membership.gate);
  if (status === 'loading') return <Loading label={t.loading} />;
  if (status === 'error') {
    return (
      <Banner tone="error">
        {t.error}{' '}
        <Button variant="ghost" size="small" onClick={reload}>
          {t.retry}
        </Button>
      </Banner>
    );
  }
  if (!current) return <CreateMovePage />;
  return <Outlet />;
}
