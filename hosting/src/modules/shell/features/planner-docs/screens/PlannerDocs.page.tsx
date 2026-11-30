import { ButtonLink } from '@design/buttons';
import { AttributeTable, CodeBlock, DocIndex, DocSection, DocumentationGuide } from '@design/docs';
import { Section, Stack } from '@design/containers';
import { Text } from '@design/typography';
import { useTranslation } from '@/shared/i18n';
import { plannerExamples } from '../examples';
import { plannerFields } from '../fields';

export function PlannerDocsPage() {
  const { scoped: t } = useTranslation((translation) => translation.shell.plannerDocs);
  const examples = plannerExamples(t.names);
  const copy = { copy: t.copy, copied: t.copied, copyFailed: t.copyFailed };
  const sections = [
    {
      id: 'first-steps',
      ...t.transfer,
      rows: [],
      children: (
        <Stack gap={4}>
          {Object.entries(t.transfer.fields).map(([title, description]) => (
            <Section key={title} title={title}>
              <Text>{description}</Text>
            </Section>
          ))}
          <ButtonLink to="/home">{t.openApartment}</ButtonLink>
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
      id: 'unloading',
      ...t.unloading,
      rows: plannerFields('unloading', t.unloading.fields),
      children: null,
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
  ];
  return (
    <DocumentationGuide
      title={t.title}
      subtitle={t.subtitle}
      eyebrow={t.eyebrow}
      index={<DocIndex label={t.index} entries={sections} />}
    >
      {sections.map(({ id, title, intro, rows, children }, index) => (
        <DocSection key={id} id={id} title={title} number={index + 1} intro={intro}>
          {rows.length > 0 && (
            <AttributeTable rows={rows} labels={t.attributes} compact caption={title} />
          )}
          {children}
        </DocSection>
      ))}
    </DocumentationGuide>
  );
}
