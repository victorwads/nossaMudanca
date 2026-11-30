import { ButtonLink } from '@design/buttons';
import { Card, SceneLayout, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Viewer3D } from '@design/viewer3d';
import { Text } from '@design/typography';
import { useFloor3DViewModel } from './Floor3D.viewmodel';

export function Floor3DPage() {
  const vm = useFloor3DViewModel();
  return (
    <SceneLayout
      scene={
        <Viewer3D
          label={vm.t.scene3d.label}
          loadingLabel={vm.t.scene3d.loading}
          unavailableLabel={vm.t.scene3d.unavailable}
          rooms={vm.rooms}
          boxes={vm.boxes}
          models={vm.models}
          selectedId={vm.selectedId}
          onSelect={vm.select}
          height="var(--ds-planner-stage-height, min(65vh, 560px))"
        />
      }
      panel={
        vm.selected ? (
          <Card>
            <Stack gap={2}>
              <Text variant="strong">{vm.selected.name}</Text>
              <Text variant="small">{vm.selected.dimensions}</Text>
              {vm.selected.warnings.map((warning) => (
                <Banner key={warning} tone="warning">
                  {warning}
                </Banner>
              ))}
              <ButtonLink to={vm.selected.editTo} variant="secondary" size="small">
                {vm.t.plan2d.edit}
              </ButtonLink>
            </Stack>
          </Card>
        ) : (
          <Text variant="muted">{vm.t.scene3d.hint}</Text>
        )
      }
    />
  );
}
