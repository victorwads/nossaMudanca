import { Button } from '@design/buttons';
import { Row, Section, Stack } from '@design/containers';
import { Banner, EmptyState, Loading } from '@design/feedback';
import { SelectField, TextField } from '@design/forms';
import { List, ListItem } from '@design/lists';
import { Thumbnail } from '@design/media';
import { Viewer3D } from '@design/viewer3d';
import { MoveModelImport } from '../components/MoveModelImport';
import { useCatalogViewModel } from './Catalog.viewmodel';

export function CatalogPage() {
  const vm = useCatalogViewModel();
  const { t } = vm;
  return (
    <Section title={t.title}>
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
        {vm.type === 'materials' && (
          <SelectField
            label={t.filter}
            value={vm.filter}
            onChange={vm.setFilter}
            options={vm.filters}
          />
        )}
        {vm.selectedName && (
          <Section
            title={vm.selectedName}
            actions={
              <Button size="small" variant="secondary" onClick={vm.close}>
                {t.closePreview}
              </Button>
            }
          >
            <Stack gap={3}>
              {vm.preview && (
                <Viewer3D
                  models={[vm.preview]}
                  label={vm.selectedName}
                  fitKey={vm.preview.id}
                  height={320}
                  grid={false}
                  controls={{
                    names: false,
                    dimensions: false,
                    areaNames: false,
                    environment: true,
                  }}
                />
              )}
              {vm.tint && (
                <TextField
                  label={t.tint}
                  type="color"
                  value={vm.tint.value}
                  onChange={vm.tint.set}
                />
              )}
              <SelectField
                label={t.target}
                value={vm.targetId}
                onChange={vm.setTarget}
                options={vm.targets}
              />
              <Button disabled={!vm.canApply} onClick={vm.apply}>
                {t.apply}
              </Button>
              {vm.applied && <Banner tone="info">{t.applied}</Banner>}
            </Stack>
          </Section>
        )}
        {vm.type === 'materials' && (
          <Row gap={3}>
            {vm.materials.map((material) => (
              <Button variant="secondary" key={material.id} onClick={material.open}>
                <Stack gap={1}>
                  <Thumbnail url={material.thumbnail} alt="" color={material.color} />
                  {material.name}
                </Stack>
              </Button>
            ))}
          </Row>
        )}
        {vm.type === 'models' && (
          <>
            <Section title={t.standardModels}>
              <List label={t.standardModels}>
                {vm.models
                  .filter((entry) => !entry.custom)
                  .map((entry) => (
                    <ListItem
                      key={entry.id}
                      title={entry.name}
                      subtitle={entry.detail}
                      trailing={
                        <Button size="small" variant="secondary" onClick={entry.open}>
                          {t.preview}
                        </Button>
                      }
                    />
                  ))}
              </List>
            </Section>
            <Section title={t.moveModels}>
              <Stack gap={2}>
                <MoveModelImport state={vm.modelImport} />
                {vm.status === 'loading' && <Loading label={t.loading} />}
                {vm.status === 'error' && (
                  <Banner tone="error">
                    <Row>
                      {t.error}
                      <Button size="small" onClick={vm.retry}>
                        {vm.commons.retry}
                      </Button>
                    </Row>
                  </Banner>
                )}
                {vm.status === 'ready' && !vm.models.some((entry) => entry.custom) && (
                  <EmptyState title={t.empty} />
                )}
                <List label={t.moveModels}>
                  {vm.models
                    .filter((entry) => entry.custom)
                    .map((entry) => (
                      <ListItem
                        key={entry.id}
                        title={entry.name}
                        subtitle={entry.detail}
                        trailing={
                          <Button size="small" variant="secondary" onClick={entry.open}>
                            {t.preview}
                          </Button>
                        }
                      />
                    ))}
                </List>
              </Stack>
            </Section>
          </>
        )}
      </Stack>
    </Section>
  );
}
