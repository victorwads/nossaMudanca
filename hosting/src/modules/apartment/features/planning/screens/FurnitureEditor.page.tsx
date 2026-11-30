import { Navigate, useParams } from 'react-router';
import { Button, ButtonLink } from '@design/buttons';
import { Row, Section, Stack } from '@design/containers';
import { Banner, Loading } from '@design/feedback';
import { Form, SelectField, TextField } from '@design/forms';
import { Thumbnail } from '@design/media';
import { Viewer3D } from '@design/viewer3d';
import { useFurnitureEditorViewModel } from './FurnitureEditor.viewmodel';

export function FurnitureEditorPage() {
  const { furnitureId = '' } = useParams();
  return <FurnitureEditor key={furnitureId} id={furnitureId} />;
}

function FurnitureEditor({ id }: { id: string }) {
  const vm = useFurnitureEditorViewModel(id);
  const { furniture: t, catalog: c } = vm.t;
  if (vm.redirect) return <Navigate to={vm.redirect} replace />;
  return (
    <Section
      title={vm.title}
      actions={
        <ButtonLink variant="secondary" size="small" to={vm.back}>
          {t.close}
        </ButtonLink>
      }
    >
      <Form onSubmit={vm.save}>
        {vm.warnings.map((warning) => (
          <Banner key={warning} tone="warning">
            {warning}
          </Banner>
        ))}
        <TextField
          label={t.name}
          value={vm.draft.name}
          onChange={vm.setName}
          placeholder={t.namePlaceholder}
        />
        <Row gap={2}>
          {vm.dimensions.map((input) => (
            <TextField
              key={input.key}
              compact
              label={input.label}
              value={input.value}
              onChange={input.set}
              inputMode="decimal"
            />
          ))}
        </Row>
        <SelectField
          label={t.room}
          options={vm.roomOptions}
          value={vm.draft.roomId}
          onChange={vm.setRoom}
        />
        <SelectField
          label={t.transport}
          options={vm.transports}
          value={vm.draft.transport}
          onChange={vm.setTransport}
        />
        <Stack gap={2}>
          {vm.catalogStatus === 'loading' && <Loading label={c.loading} />}
          {vm.catalogStatus === 'error' && (
            <Banner tone="warning">
              <Row>
                {c.error}
                <Button size="small" variant="secondary" onClick={vm.retry}>
                  {vm.commons.retry}
                </Button>
              </Row>
            </Banner>
          )}
          <SelectField
            label={c.model}
            options={vm.modelOptions}
            value={vm.draft.modelId ?? ''}
            onChange={vm.setModel}
          />
          {vm.modelThumbnail && <Thumbnail {...vm.modelThumbnail} />}
          <SelectField
            label={c.material}
            options={vm.materialOptions}
            value={vm.draft.materialId ?? ''}
            onChange={vm.setMaterial}
          />
          {vm.slots.map(({ slot, label, value, options, set }) => (
            <SelectField key={slot} label={label} options={options} value={value} onChange={set} />
          ))}
        </Stack>
        <Section title={t.preview}>
          <Viewer3D
            {...vm.scene}
            label={t.preview}
            height={260}
            grid={false}
            controls={{ areaNames: false }}
          />
        </Section>
        {vm.error && <Banner tone="error">{vm.error}</Banner>}
        <Row>
          <Button type="submit" variant="primary">
            {t.save}
          </Button>
          {!vm.creating && (
            <Button variant="danger" onClick={vm.remove}>
              {t.remove}
            </Button>
          )}
        </Row>
      </Form>
    </Section>
  );
}
