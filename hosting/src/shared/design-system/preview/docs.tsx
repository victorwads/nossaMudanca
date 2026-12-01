import type { ComponentName } from './reference';
import { useState } from 'react';
import {
  AttributeTable,
  CodeBlock,
  DocChipGroups,
  DocIndex,
  DocNotes,
  DocSection,
  DocumentationGuide,
  ReferenceEntry,
  ReferenceGroup,
  ReferenceLayout,
} from '../docs';
import { Icon } from '../typography';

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

export function DocsPreview({ name }: { name: ComponentName<'docs'> }) {
  const [expanded, setExpanded] = useState(true);
  const introId = `docs-${name}/introduction`;
  const entries = [{ id: introId, title: 'Introduction' }];

  switch (name) {
    case 'AttributeTable':
      return (
        <>
          <AttributeTable rows={rows} labels={labels} caption="Properties" />
          <AttributeTable rows={rows} labels={labels} compact caption="Compact properties" />
        </>
      );
    case 'CodeBlock':
      return (
        <CodeBlock
          title="Example"
          code={'const title = "Hello";'}
          language="ts"
          copy="Copy"
          copied="Copied"
          copyFailed="Copy failed"
        />
      );
    case 'DocChipGroups':
      return (
        <DocChipGroups
          groups={[
            {
              id: 'boxes',
              title: 'Boxes',
              summary: 'Items and photos',
              icon: <Icon name="package" size={18} />,
              count: { value: 3, label: 'Tools' },
              items: ['boxes_list_boxes', 'boxes_get_box', 'boxes_create_box'],
            },
            {
              id: 'truck',
              title: 'Transport',
              summary: 'Vehicle and load plan',
              icon: <Icon name="truck" size={18} />,
              count: { value: 2, label: 'Tools' },
              items: ['truck_get_plan', 'truck_update_config'],
            },
          ]}
        />
      );
    case 'DocIndex':
      return (
        <>
          <DocIndex entries={entries} label="Index" />
          <DocSection id={introId} title="Introduction">
            Content
          </DocSection>
        </>
      );
    case 'DocNotes':
      return <DocNotes entries={{ Units: 'Lengths are expressed in meters.' }} />;
    case 'DocSection':
      return (
        <DocSection id={introId} title="Introduction" number={1} intro="Example documentation.">
          Content
        </DocSection>
      );
    case 'DocumentationGuide':
      return (
        <DocumentationGuide
          title="Guide"
          subtitle="Introduction"
          eyebrow="Docs"
          index={<DocIndex entries={entries} label="Index" />}
        >
          <DocSection id={introId} title="Introduction" intro="Guide content">
            Content
          </DocSection>
        </DocumentationGuide>
      );
    case 'ReferenceEntry':
      return (
        <ReferenceEntry
          name="Button"
          title="Button"
          description="Triggers an action"
          icon={<Icon name="hand" />}
          badge={{ label: 'Writes', tone: 'write' }}
          note={{ label: 'Original text', text: 'An interactive control.' }}
        >
          An interactive control.
        </ReferenceEntry>
      );
    case 'ReferenceGroup':
      return (
        <ReferenceGroup
          id="preview-components"
          title="Components"
          intro="Example components"
          icon={<Icon name="layers" size={20} />}
          count={{ value: 1, label: 'Tools' }}
          expanded={expanded}
          onToggle={() => setExpanded(!expanded)}
        >
          <ReferenceEntry name="Button" title="Button" description="Triggers an action">
            An interactive control.
          </ReferenceEntry>
        </ReferenceGroup>
      );
    case 'ReferenceLayout':
      return (
        <ReferenceLayout index={<DocIndex label="Index" entries={entries} />}>
          <DocSection id={introId} title="Introduction">
            Content
          </DocSection>
        </ReferenceLayout>
      );
  }
}
