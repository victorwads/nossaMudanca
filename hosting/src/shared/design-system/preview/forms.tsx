import type { ComponentName } from './reference';
import { useState } from 'react';
import { Button } from '../buttons';

import {
  CheckboxField,
  CycleChips,
  DimensionsInput,
  FileButton,
  FilterChips,
  Form,
  IconToggle,
  MeasureInput,
  QuantityStepper,
  RangeField,
  SelectField,
  SwitchField,
  TextField,
} from '../forms';

export function FormsPreview({ name }: { name: ComponentName<'forms'> }) {
  const [itemName, setName] = useState('Books');
  const [measure, setMeasure] = useState('40');
  const [dimensions, setDimensions] = useState(['40', '30', '20']);
  const [category, setCategory] = useState('home');
  const [checked, setChecked] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [cycle, setCycle] = useState(0);
  const [complete, setComplete] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [range, setRange] = useState(50);
  const [invalid, setInvalid] = useState('');
  const [fileName, setFileName] = useState('No file selected');

  switch (name) {
    case 'CheckboxField':
      return (
        <CheckboxField
          label="Fragile"
          description="Handle with care"
          checked={checked}
          onChange={setChecked}
        />
      );
    case 'CycleChips':
      return (
        <CycleChips
          label="Filter"
          items={[
            {
              id: 'status',
              label: cycle === 0 ? 'Status' : cycle === 1 ? 'Open' : 'Closed',
              ariaLabel: 'Status filter',
              active: cycle !== 0,
              step: cycle,
              steps: 2,
              onCycle: () => setCycle((value) => (value + 1) % 3),
            },
          ]}
        />
      );
    case 'DimensionsInput':
      return (
        <DimensionsInput
          fields={
            (['Width', 'Height', 'Depth'] as const).map((label, index) => ({
              label,
              value: dimensions[index] ?? '',
              onChange: (value: string) =>
                setDimensions((old) => old.map((item, i) => (i === index ? value : item))),
            })) as [
              { label: string; value: string; onChange: (value: string) => void },
              { label: string; value: string; onChange: (value: string) => void },
              { label: string; value: string; onChange: (value: string) => void },
            ]
          }
        />
      );
    case 'FilterChips':
      return (
        <FilterChips
          label="Filter"
          items={[
            { id: 'mine', label: 'Mine only', pressed: checked, onToggle: setChecked },
            { id: 'open', label: 'Open only', pressed: enabled, onToggle: setEnabled },
          ]}
        />
      );
    case 'FileButton':
      return (
        <>
          <FileButton accept="image/*" onSelect={(file) => setFileName(file.name)}>
            Choose image
          </FileButton>
          <output>{fileName}</output>
        </>
      );
    case 'Form':
      return (
        <Form onSubmit={() => setComplete(true)}>
          <TextField label="Name" value={itemName} onChange={setName} />
          <Button type="submit">Submit</Button>
          {complete && <output>Submitted</output>}
        </Form>
      );
    case 'IconToggle':
      return (
        <IconToggle
          checked={complete}
          onChange={setComplete}
          checkedLabel="Packed"
          uncheckedLabel="Not packed"
          description="Packing status"
        />
      );
    case 'MeasureInput':
      return <MeasureInput label="Width" unit="cm" value={measure} onChange={setMeasure} />;
    case 'QuantityStepper':
      return (
        <QuantityStepper
          value={quantity}
          onDecrease={() => setQuantity((n) => Math.max(1, n - 1))}
          onIncrease={() => setQuantity((n) => n + 1)}
          decreaseLabel="Decrease quantity"
          increaseLabel="Increase quantity"
          decreaseDisabled={quantity <= 1}
        />
      );
    case 'RangeField':
      return (
        <RangeField
          label="Capacity"
          value={range}
          min={0}
          max={100}
          valueText={`${range}%`}
          step={5}
          scale={{ minLabel: '0%', maxLabel: '100%' }}
          description="Steps of 5%"
          reset={{ label: 'Reset to 50%', value: 50 }}
          onChange={setRange}
        />
      );
    case 'SelectField':
      return (
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={[
            { value: 'home', label: 'Home' },
            { value: 'office', label: 'Office' },
          ]}
        />
      );
    case 'SwitchField':
      return (
        <>
          <SwitchField label="Notifications" checked={enabled} onChange={setEnabled} />
          <SwitchField label="Unavailable" checked={false} onChange={setEnabled} disabled />
        </>
      );
    case 'TextField':
      return (
        <>
          <TextField label="Name" value={itemName} onChange={setName} placeholder="Item name" />
          <TextField
            label="Invalid example"
            value={invalid}
            onChange={setInvalid}
            error={invalid ? null : 'This field is required'}
          />
        </>
      );
  }
}
