import { Button, ButtonLink } from '@design/buttons';
import { Card, Collapsible, Row, Section, Stack } from '@design/containers';
import { Banner } from '@design/feedback';
import { CheckboxField, DimensionsInput, Form, SelectField, TextField } from '@design/forms';
import { PersonList } from '@design/media';
import { StatusNote, Text } from '@design/typography';
import { useBoxInfoViewModel } from './BoxInfo.viewmodel';

export function BoxInfoPage() {
  const vm = useBoxInfoViewModel();
  return (
    <Stack gap={4}>
      <Section
        title={vm.t.generalTitle}
        actions={
          <>
            {vm.closed && (
              <StatusNote tone="success" label={vm.t.closedOn} text={vm.t.closedShort} />
            )}
            <Button variant="subtle" size="small" onClick={vm.toggleClosed}>
              {vm.closed ? vm.t.reopenAction : vm.t.closeAction}
            </Button>
          </>
        }
      >
        <Row gap={2} justify="end">
          {vm.labeled && (
            <StatusNote tone="labeled" label={vm.t.labeledOn} text={vm.t.labeledShort} />
          )}
          <Button variant="subtle" size="small" onClick={vm.toggleLabel}>
            {vm.labeled ? vm.t.clearLabelAction : vm.t.markLabelAction}
          </Button>
        </Row>
        <TextField
          label={vm.t.name}
          placeholder={vm.t.namePlaceholder}
          value={vm.name}
          onChange={vm.setName}
          onBlur={vm.commitName}
        />
        <TextField
          label={vm.t.category}
          placeholder={vm.t.categoryPlaceholder}
          value={vm.category}
          onChange={vm.setCategory}
          onBlur={vm.commitCategory}
        />
        <SelectField
          label={vm.parentLabel}
          value={vm.parentValue}
          options={vm.parentOptions}
          onChange={vm.changeParent}
        />
        {vm.parentError && <Banner tone="error">{vm.parentError}</Banner>}
        <CheckboxField
          label={vm.t.fragile.toggle}
          checked={vm.fragile.checked}
          onChange={vm.fragile.setChecked}
          description={vm.t.fragile.description}
        />
        {vm.fragile.checked && (
          <>
            <TextField
              label={vm.t.fragile.noteLabel}
              placeholder={vm.t.fragile.notePlaceholder}
              value={vm.fragile.note}
              onChange={vm.fragile.setNote}
              onBlur={vm.fragile.commitNote}
            />
            <Row gap={2}>
              <Text variant="small">{vm.t.fragile.suggestionsLabel}</Text>
              {vm.fragile.suggestions.map((suggestion) => (
                <Button
                  key={suggestion.key}
                  size="small"
                  variant={suggestion.selected ? 'primary' : 'secondary'}
                  onClick={suggestion.apply}
                >
                  {suggestion.label}
                </Button>
              ))}
            </Row>
          </>
        )}
        <Card>
          {vm.summary.map((line) => (
            <Text key={line} variant="small">
              {line}
            </Text>
          ))}
        </Card>
      </Section>

      <Section title={vm.transportCode.title}>
        <SelectField
          label={vm.transportCode.transportLabel}
          value={vm.transportCode.transport}
          options={vm.transportCode.transportOptions}
          onChange={vm.transportCode.setTransport}
        />
        {vm.transportCode.suggestion && (
          <Card>
            <Stack gap={2}>
              <Text variant="small">{vm.transportCode.suggestion.text}</Text>
              <Row gap={2}>
                <Button
                  size="small"
                  variant="secondary"
                  onClick={vm.transportCode.suggestion.apply}
                >
                  {vm.transportCode.suggestion.action}
                </Button>
              </Row>
            </Stack>
          </Card>
        )}
        {vm.transportCode.open ? (
          <Card>
            <Stack gap={2}>
              <SelectField
                label={vm.transportCode.prefixLabel}
                value={vm.transportCode.prefix}
                options={vm.transportCode.prefixOptions}
                onChange={vm.transportCode.selectPrefix}
              />
              <Text variant="small">{vm.transportCode.preview}</Text>
              <Row gap={2}>
                <Button onClick={vm.transportCode.confirm} disabled={!vm.transportCode.canConfirm}>
                  {vm.transportCode.confirmLabel}
                </Button>
                <Button
                  variant="ghost"
                  onClick={vm.transportCode.cancel}
                  disabled={vm.transportCode.changing}
                >
                  {vm.transportCode.cancelLabel}
                </Button>
              </Row>
            </Stack>
          </Card>
        ) : (
          <Row gap={2}>
            <Button variant="secondary" size="small" onClick={vm.transportCode.start}>
              {vm.transportCode.changeLabel}
            </Button>
          </Row>
        )}
      </Section>

      {vm.destination && (
        <Section title={vm.t.destinationTitle}>
          {vm.destination.busy ? (
            <Text variant="muted">{vm.t.destinationLoading}</Text>
          ) : vm.destination.hasRooms ? (
            <SelectField
              label={vm.t.destinationLabel}
              value={vm.destination.value}
              options={vm.destination.options}
              onChange={vm.destination.change}
            />
          ) : (
            !vm.destination.error && (
              <ButtonLink to={vm.destination.homeTo} variant="secondary" size="small">
                {vm.t.destinationNoPlan}
              </ButtonLink>
            )
          )}
          {vm.destination.error && <Banner tone="error">{vm.t.destinationError}</Banner>}
        </Section>
      )}

      <Collapsible title={vm.t.dimensionsTitle} summary={vm.dimensionsSummary}>
        <Form onSubmit={vm.saveDimensions}>
          <DimensionsInput
            fields={[
              { label: vm.t.width, value: vm.dimensions.width, onChange: vm.setWidth },
              { label: vm.t.height, value: vm.dimensions.height, onChange: vm.setHeight },
              { label: vm.t.depth, value: vm.dimensions.depth, onChange: vm.setDepth },
            ]}
          />
          {vm.dimensionsError && <Banner tone="error">{vm.dimensionsError}</Banner>}
          <Row gap={2}>
            <Button type="submit" variant="secondary">
              {vm.t.saveDimensions}
            </Button>
            <Button variant="ghost" onClick={vm.clearDimensions}>
              {vm.t.clearDimensions}
            </Button>
          </Row>
        </Form>
      </Collapsible>

      <Collapsible title={vm.contributorsTitle}>
        {vm.contributors.length > 0 ? (
          <PersonList people={vm.contributors} label={vm.contributorsTitle} />
        ) : (
          <Text variant="muted">{vm.noContributors}</Text>
        )}
      </Collapsible>

      <Row justify="end">
        <Button variant="danger" onClick={vm.deleteBox}>
          {vm.t.deleteBox}
        </Button>
      </Row>
    </Stack>
  );
}
