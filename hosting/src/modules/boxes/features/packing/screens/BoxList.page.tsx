import { Button, ButtonLink } from '@design/buttons';
import { Row, Screen, Section, Stack } from '@design/containers';
import { Banner, EmptyState, Loading } from '@design/feedback';
import { FilterChips, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { CodeTitle, Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { useBoxListViewModel } from './BoxList.viewmodel';
import { ParentBadge } from './ParentBadge';

export function BoxListPage({
  selectedCode,
  revision,
}: {
  selectedCode: string | undefined;
  revision: number;
}) {
  const vm = useBoxListViewModel(selectedCode, revision);
  const { scoped: commons } = useTranslation((translation) => translation.commons);
  const newBoxButton = (
    <Button onClick={vm.createBox} disabled={vm.creating}>
      {vm.creating ? vm.t.creating : vm.t.newBox}
    </Button>
  );
  // Secundário: caixa do carro (CR) ou interna (CI); o "+ Nova caixa" continua 1 clique (CX).
  const otherTypes = (
    <Row gap={2} justify="end">
      {vm.otherTypes.open &&
        vm.otherTypes.options.map((option) => (
          <Button
            key={option.prefix}
            variant="secondary"
            size="small"
            onClick={option.create}
            disabled={vm.creating}
          >
            {option.label}
          </Button>
        ))}
      <Button variant="subtle" size="small" onClick={vm.otherTypes.toggle}>
        {vm.otherTypes.toggleLabel}
      </Button>
    </Row>
  );

  return (
    <Screen
      title={vm.t.title}
      subtitle={vm.t.subtitle(vm.total)}
      actions={vm.total > 0 && newBoxButton}
    >
      {vm.error && <Banner tone="error">{vm.error}</Banner>}
      {vm.status === 'loading' && <Loading label={vm.t.loading} />}
      {vm.status === 'error' && (
        <Banner tone="error">
          <Stack gap={2}>
            {vm.t.loadError}
            <Button variant="secondary" size="small" onClick={vm.retry}>
              {commons.retry}
            </Button>
          </Stack>
        </Banner>
      )}
      {vm.status === 'ready' && vm.total === 0 && (
        <EmptyState
          icon="📦"
          title={vm.t.emptyTitle}
          description={vm.t.emptyDescription}
          action={newBoxButton}
        />
      )}
      {vm.status === 'ready' && vm.total === 0 && otherTypes}
      {vm.status === 'ready' && vm.total > 0 && (
        <>
          <Stack gap={2}>
            <TextField
              type="search"
              inputMode="search"
              label={vm.t.search}
              placeholder={vm.t.searchPlaceholder}
              value={vm.query}
              onChange={vm.setQuery}
            />
            <FilterChips label={vm.t.filtersLabel} items={vm.filters} />
          </Stack>
          {vm.hasResults ? (
            <List>
              {vm.rows.map((row) =>
                // Com badge clicável, a linha vira botão (link dentro de link não é válido).
                row.parent ? (
                  <ListItem
                    key={row.code}
                    current={row.current}
                    onSelect={row.open}
                    title={<CodeTitle code={row.code} name={row.name} marks={row.marks} />}
                    subtitle={row.subtitle}
                    trailing={<ParentBadge parent={row.parent} />}
                    chevron
                  />
                ) : (
                  <ListItem
                    key={row.code}
                    current={row.current}
                    to={row.to}
                    title={<CodeTitle code={row.code} name={row.name} marks={row.marks} />}
                    subtitle={row.subtitle}
                    chevron
                  />
                ),
              )}
            </List>
          ) : (
            <Stack gap={1}>
              <Text variant="muted">{vm.noResultsText}</Text>
              {(vm.query || vm.hasActiveFilters) && (
                <Row gap={2}>
                  {vm.query && (
                    <Button variant="subtle" onClick={() => vm.setQuery('')}>
                      {vm.t.clearSearch}
                    </Button>
                  )}
                  {vm.hasActiveFilters && (
                    <Button variant="subtle" onClick={vm.clearFilters}>
                      {vm.t.clearFilters}
                    </Button>
                  )}
                </Row>
              )}
            </Stack>
          )}
          {vm.semantic.visible && (
            <Section title={vm.t.semanticTitle}>
              {vm.semantic.searching && <Loading label={vm.semantic.searchingLabel} />}
              {vm.semantic.failed && <Banner tone="error">{vm.t.semanticError}</Banner>}
              {vm.semantic.empty && <Text variant="muted">{vm.t.semanticEmpty}</Text>}
              {vm.semantic.rows.length > 0 && (
                <List label={vm.t.semanticTitle}>
                  {vm.semantic.rows.map((row) => (
                    <ListItem
                      key={row.key}
                      to={row.to}
                      title={row.title}
                      subtitle={row.subtitle}
                      chevron
                    />
                  ))}
                </List>
              )}
            </Section>
          )}
          <Row justify="between">
            {otherTypes}
            <ButtonLink variant="subtle" size="small" to={vm.printBatchTo}>
              {vm.t.printBatch}
            </ButtonLink>
          </Row>
        </>
      )}
    </Screen>
  );
}
