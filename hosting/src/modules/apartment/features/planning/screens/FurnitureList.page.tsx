import { Navigate } from 'react-router';
import { ButtonLink } from '@design/buttons';
import { Row, Section, Stack } from '@design/containers';
import { Badge, EmptyState, Loading } from '@design/feedback';
import { TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Text } from '@design/typography';
import { useFurnitureListViewModel } from './FurnitureList.viewmodel';

export function FurnitureListPage() {
  const vm = useFurnitureListViewModel();
  if (vm.redirect) return <Navigate to={vm.redirect} replace />;
  return (
    <Stack gap={4}>
      <Row justify="between">
        <Text variant="strong">{vm.title}</Text>
        <ButtonLink variant="primary" size="small" to={vm.newTo}>
          {vm.t.furniture.add}
        </ButtonLink>
      </Row>
      {vm.empty ? (
        <EmptyState icon="🛋️" title={vm.t.furniture.empty} />
      ) : (
        <TextField
          type="search"
          label={vm.t.furniture.searchLabel}
          placeholder={vm.t.furniture.searchExample}
          value={vm.query}
          onChange={vm.setQuery}
        />
      )}
      {vm.noMatches && <EmptyState icon="🔎" title={vm.t.furniture.searchEmpty} />}
      {vm.groups.map((group) => (
        <Section key={group.id} title={group.title}>
          <List label={group.label}>
            {group.furniture.map((item) => (
              <ListItem
                key={item.id}
                title={item.name}
                subtitle={
                  <Stack gap={1}>
                    <Text variant="small">{item.dimensions}</Text>
                    {item.warnings.map((warning) => (
                      <Text key={warning} variant="small">
                        {vm.t.furniture.warningLine(warning)}
                      </Text>
                    ))}
                  </Stack>
                }
                trailing={
                  item.box ? (
                    <Badge>{vm.t.unloading.box}</Badge>
                  ) : (
                    item.transport !== 'none' && (
                      <Badge>{vm.t.furniture.transports[item.transport]}</Badge>
                    )
                  )
                }
                to={item.to}
                chevron
              />
            ))}
          </List>
        </Section>
      ))}
      {vm.searching && <Loading label={vm.t.furniture.semanticSearching} />}
      {vm.semanticRows.length > 0 && (
        <Section title={vm.t.furniture.semanticTitle}>
          <List label={vm.t.furniture.semanticTitle}>
            {vm.semanticRows.map((item) => (
              <ListItem
                key={item.id}
                title={item.name}
                subtitle={
                  <Stack gap={1}>
                    <Text variant="small">{item.room}</Text>
                    <Text variant="small">{item.dimensions}</Text>
                  </Stack>
                }
                trailing={<Badge>{vm.t.furniture.transports[item.transport]}</Badge>}
                to={item.to}
                chevron
              />
            ))}
          </List>
        </Section>
      )}
    </Stack>
  );
}
