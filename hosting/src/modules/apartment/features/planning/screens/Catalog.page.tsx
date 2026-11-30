import { Button } from '@design/buttons';
import { Row, Section, Stack } from '@design/containers';
import { Banner, EmptyState, Loading } from '@design/feedback';
import { SelectField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Thumbnail } from '@design/media';
import { useCatalogViewModel } from './Catalog.viewmodel';

export function CatalogPage() {
  const vm = useCatalogViewModel();
  const { t } = vm;
  return (
    <Section title={t.title}>
      {vm.status === 'loading' && <Loading label={t.loading} />}
      {vm.status === 'error' && (
        <Banner tone="error">
          <Row>
            {t.error}
            <Button variant="secondary" size="small" onClick={vm.retry}>
              {vm.commons.retry}
            </Button>
          </Row>
        </Banner>
      )}
      {vm.status === 'ready' && (
        <Stack gap={3}>
          <Row>
            {vm.types.map(({ value, label }) => (
              <Button
                key={value}
                size="small"
                variant={value === vm.type ? 'primary' : 'secondary'}
                onClick={() => vm.setType(value)}
              >
                {label}
              </Button>
            ))}
          </Row>
          <SelectField
            label={t.filter}
            value={vm.filter}
            onChange={vm.setFilter}
            options={vm.filters}
          />
          <SelectField
            label={t.target}
            value={vm.targetId}
            onChange={vm.setTarget}
            options={vm.targets}
          />
          {vm.applied && <Banner tone="info">{t.applied}</Banner>}
          {!vm.entries.length && <EmptyState title={t.empty} />}
          <List label={t.title}>
            {vm.entries.map((entry) => (
              <ListItem
                key={entry.id}
                title={entry.name}
                subtitle={entry.detail}
                leading={<Thumbnail url={entry.url} alt={entry.name} color={entry.color} />}
                trailing={
                  <Button
                    variant="secondary"
                    size="small"
                    disabled={!entry.canApply}
                    onClick={entry.apply}
                  >
                    {t.apply}
                  </Button>
                }
              />
            ))}
          </List>
        </Stack>
      )}
    </Section>
  );
}
