import { ButtonLink } from '@design/buttons';
import { useTranslation } from '@/shared/i18n';
import { useMoves } from '../context/moveContext';
import { membershipPaths } from '../paths';

/** Atalho do cabeçalho: nome da mudança atual, leva à troca e aos membros. */
export function MoveSwitcher() {
  const { current } = useMoves();
  const { scoped: t } = useTranslation((translation) => translation.moves.membership);
  if (!current) return null;
  return (
    <ButtonLink
      to={membershipPaths.settings}
      variant="ghost"
      size="small"
      accessibleLabel={t.switcher.label}
    >
      {t.switcher.current(current.name || t.create.defaultName)}
    </ButtonLink>
  );
}
