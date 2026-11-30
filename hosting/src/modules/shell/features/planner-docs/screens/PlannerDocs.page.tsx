import { ButtonLink } from '@design/buttons';
import { CodeExample, DocumentationGuide } from '@design/docs';
import { useTranslation } from '@/shared/i18n';
import { plannerExamples } from '../examples';

export function PlannerDocsPage() {
  const { scoped: t } = useTranslation((translation) => translation.shell.plannerDocs);
  const examples = plannerExamples(t.names);
  const copy = { copy: t.copy, copied: t.copied, copyFailed: t.copyFailed };
  return (
    <DocumentationGuide
      title={t.title}
      subtitle={t.subtitle}
      eyebrow={t.eyebrow}
      indexLabel={t.index}
      sections={[
        {
          id: 'plan',
          ...t.plan,
          children: <CodeExample title={t.completePlan} code={examples.plan} {...copy} />,
        },
        {
          id: 'rooms',
          ...t.rooms,
          children: <CodeExample title={t.roomExample} code={examples.room} {...copy} />,
        },
        {
          id: 'furniture',
          ...t.furniture,
          children: <CodeExample title={t.furnitureExample} code={examples.furniture} {...copy} />,
        },
        {
          id: 'models',
          ...t.models,
          children: (
            <>
              <CodeExample title={t.procedural} code={examples.procedural} {...copy} />
              <CodeExample title={t.glb} code={examples.glb} {...copy} />
            </>
          ),
        },
        {
          id: 'materials',
          ...t.materials,
          children: <CodeExample title={t.materialExample} code={examples.material} {...copy} />,
        },
        {
          id: 'import-export',
          ...t.transfer,
          children: <ButtonLink to="/home">{t.openApartment}</ButtonLink>,
        },
      ]}
    />
  );
}
