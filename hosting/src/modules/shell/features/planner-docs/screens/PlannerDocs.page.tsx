import { ButtonLink } from '@design/buttons';
import {
  AttributeTable,
  CodeBlock,
  DocChipGroups,
  DocIndex,
  DocNotes,
  DocSection,
  DocumentationGuide,
} from '@design/docs';
import { Collapsible, Row, Stack } from '@design/containers';
import { Icon } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { plannerExamples } from '../examples';
import { plannerFields } from '../fields';
import { toolDomains } from '../toolGroups';

const domainIcons = {
  move: 'map-pin',
  boxes: 'package',
  home: 'house',
  truck: 'truck',
  chat: 'message-circle',
} as const;

export function PlannerDocsPage() {
  const { scoped: t } = useTranslation((translation) => translation.shell.plannerDocs);
  const { scoped: toolsText } = useTranslation((translation) => translation.assistant.tools);
  const examples = plannerExamples(t.names);
  const copy = { copy: t.copy, copied: t.copied, copyFailed: t.copyFailed };
  const sections = [
    {
      id: 'first-steps',
      ...t.transfer,
      rows: [],
      children: (
        <Stack gap={3}>
          <Row>
            <ButtonLink to="/home">{t.openApartment}</ButtonLink>
          </Row>
          <DocNotes entries={t.transfer.fields} />
        </Stack>
      ),
    },
    {
      id: 'assistant-tools',
      ...t.tools,
      rows: [],
      children: (
        <Stack gap={4}>
          <DocChipGroups
            groups={toolDomains.map(({ id, tools }) => ({
              id,
              title: toolsText.domains[id].title,
              summary: toolsText.domains[id].summary,
              icon: <Icon name={domainIcons[id]} size={18} />,
              count: { value: tools.length, label: toolsText.countLabel },
              items: tools,
            }))}
          />
          <DocNotes entries={t.tools.fields} />
          <Row>
            <ButtonLink to="/assistant/tools">{t.toolsLink}</ButtonLink>
          </Row>
        </Stack>
      ),
    },
    {
      id: 'bundle',
      ...t.bundle,
      rows: [],
      children: (
        <Stack gap={3}>
          <DocNotes entries={t.bundle.fields} />
          <CodeBlock language="json" title={t.packageExample} code={examples.bundle} {...copy} />
        </Stack>
      ),
    },
    {
      id: 'plan',
      ...t.plan,
      rows: plannerFields('plan', t.plan.fields),
      children: (
        <Stack gap={4}>
          <CodeBlock language="json" title={t.minimalPlan} code={examples.minimal} {...copy} />
          <CodeBlock language="json" title={t.completePlan} code={examples.plan} {...copy} />
        </Stack>
      ),
    },
    {
      id: 'rooms',
      ...t.rooms,
      rows: plannerFields('rooms', t.rooms.fields),
      children: <CodeBlock language="json" title={t.roomExample} code={examples.room} {...copy} />,
    },
    {
      id: 'furniture',
      ...t.furniture,
      rows: plannerFields('furniture', t.furniture.fields),
      children: (
        <CodeBlock language="json" title={t.furnitureExample} code={examples.furniture} {...copy} />
      ),
    },
    {
      id: 'models',
      ...t.models,
      rows: plannerFields('models', t.models.fields),
      children: (
        <>
          <CodeBlock language="json" title={t.procedural} code={examples.procedural} {...copy} />
          <CodeBlock language="json" title={t.glb} code={examples.glb} {...copy} />
        </>
      ),
    },
    {
      id: 'materials',
      ...t.materials,
      rows: plannerFields('materials', t.materials.fields),
      children: (
        <CodeBlock language="json" title={t.materialExample} code={examples.material} {...copy} />
      ),
    },
    {
      id: 'unloading',
      ...t.unloading,
      rows: plannerFields('unloading', t.unloading.fields),
      children: null,
    },
  ];
  return (
    <DocumentationGuide
      title={t.title}
      subtitle={t.subtitle}
      eyebrow={t.eyebrow}
      index={<DocIndex compactId="contents" label={t.index} entries={sections} />}
    >
      {sections.map(({ id, title, intro, rows, children }, index) => (
        <DocSection
          key={id}
          id={id}
          title={title}
          number={index + 1}
          intro={intro}
          backLink={{ id: 'contents', label: t.backToIndex }}
        >
          {children}
          {rows.length > 0 && (
            <Collapsible title={t.fieldReference}>
              <AttributeTable rows={rows} labels={t.attributes} compact />
            </Collapsible>
          )}
        </DocSection>
      ))}
    </DocumentationGuide>
  );
}
