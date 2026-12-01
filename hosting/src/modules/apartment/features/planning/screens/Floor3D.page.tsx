import { Button, ButtonLink } from '@design/buttons';
import { Card, Collapsible, Row, SceneLayout, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { Viewer3D } from '@design/viewer3d';
import { Text } from '@design/typography';
import { useFloor3DViewModel } from './Floor3D.viewmodel';

export function Floor3DPage() {
  const vm = useFloor3DViewModel();
  const scene = (
    <Viewer3D
      storageKey="home"
      label={vm.t.scene3d.label}
      loadingLabel={vm.t.scene3d.loading}
      unavailableLabel={vm.t.scene3d.unavailable}
      rooms={vm.rooms}
      boxes={vm.boxes}
      models={vm.models}
      selectedId={vm.selectedId}
      onSelect={vm.select}
      height="clamp(310px, min(68dvh, 92vw), 760px)"
    />
  );
  return (
    <SceneLayout
      scene={scene}
      panel={
        vm.selected && (
          <Card>
            <Stack gap={2}>
              <Text variant="strong">{vm.selected.name}</Text>
              <Text variant="small">{vm.selected.dimensions}</Text>
              {vm.selected.warnings.map((warning) => (
                <Banner key={warning} tone="warning">
                  {warning}
                </Banner>
              ))}
              {vm.boxControls && (
                <Collapsible title={vm.t.unloading.position}>
                  <Text variant="small">{vm.t.unloading.moveHint}</Text>
                  <Row wrap gap={2}>
                    <Button
                      variant="secondary"
                      accessibleLabel={vm.t.unloading.up}
                      disabled={vm.boxControls.disabled}
                      onClick={vm.boxControls.up}
                    >
                      ↑
                    </Button>
                    <Button
                      variant="secondary"
                      accessibleLabel={vm.t.unloading.left}
                      disabled={vm.boxControls.disabled}
                      onClick={vm.boxControls.left}
                    >
                      ←
                    </Button>
                    <Button
                      variant="secondary"
                      accessibleLabel={vm.t.unloading.down}
                      disabled={vm.boxControls.disabled}
                      onClick={vm.boxControls.down}
                    >
                      ↓
                    </Button>
                    <Button
                      variant="secondary"
                      accessibleLabel={vm.t.unloading.right}
                      disabled={vm.boxControls.disabled}
                      onClick={vm.boxControls.right}
                    >
                      →
                    </Button>
                  </Row>
                  <Button
                    variant="secondary"
                    disabled={vm.boxControls.disabled}
                    onClick={vm.boxControls.rotate}
                  >
                    {vm.t.plan2d.rotate}
                  </Button>
                </Collapsible>
              )}
              <ButtonLink to={vm.selected.editTo} variant="secondary" size="small">
                {vm.selected.editLabel}
              </ButtonLink>
            </Stack>
          </Card>
        )
      }
    />
  );
}
