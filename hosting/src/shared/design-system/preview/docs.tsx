import { useState } from 'react';
import {
  AttributeTable,
  CodeBlock,
  DocIndex,
  DocSection,
  DocumentationGuide,
  ReferenceEntry,
  ReferenceGroup,
  ReferenceLayout,
} from '../docs';

const entries = [{ id: 'preview-introduction', title: 'Introduction' }];
const rows = [
  { name: 'title', type: 'string', required: true, description: 'Heading text' },
  { name: 'compact', type: 'boolean', required: false, description: 'Compact layout' },
];
const labels = {
  attribute: 'Attribute',
  type: 'Type',
  required: 'Required',
  description: 'Description',
  yes: 'Yes',
  no: 'No',
};

export function DocsPreview() {
  const [expanded, setExpanded] = useState(true);
  return (
    <DocumentationGuide
      title="Example guide"
      subtitle="A short introduction"
      eyebrow="Documentation"
      index={<DocIndex label="Contents" entries={entries} />}
    >
      <DocSection
        id="preview-introduction"
        title="Introduction"
        number={1}
        intro="Example component documentation."
      >
        <AttributeTable rows={rows} labels={labels} caption="Properties" />
        <AttributeTable rows={rows} labels={labels} compact caption="Compact properties" />
        <CodeBlock
          title="Example"
          code={'const title = "Hello";'}
          language="ts"
          copy="Copy"
          copied="Copied"
          copyFailed="Copy failed"
        />
      </DocSection>
      <ReferenceLayout
        index={
          <DocIndex
            label="Reference"
            entries={[{ id: 'preview-components', title: 'Components' }]}
          />
        }
      >
        <ReferenceGroup
          id="preview-components"
          intro="Example components"
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
        >
          <ReferenceEntry name="Button" title="Button" description="Triggers an action">
            An interactive control.
          </ReferenceEntry>
        </ReferenceGroup>
      </ReferenceLayout>
    </DocumentationGuide>
  );
}
