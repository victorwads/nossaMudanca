import { useState } from 'react';
import { Button } from '../buttons';
import { Stack } from '../containers';
import {
  CheckboxField,
  DimensionsInput,
  FileButton,
  Form,
  IconToggle,
  MeasureInput,
  QuantityStepper,
  RangeField,
  SelectField,
  SwitchField,
  TextField,
} from '../forms';

export function FormsPreview() {
  const [name, setName] = useState('Books');
  const [measure, setMeasure] = useState('40');
  const [dimensions, setDimensions] = useState(['40', '30', '20']);
  const [category, setCategory] = useState('home');
  const [checked, setChecked] = useState(false);
  const [enabled, setEnabled] = useState(true);
  const [complete, setComplete] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [range, setRange] = useState(50);
  const [invalid, setInvalid] = useState('');
  const [fileName, setFileName] = useState('No file selected');
  return (
    <Stack>
      <Form onSubmit={() => setComplete(true)}>
        <TextField label="Name" value={name} onChange={setName} placeholder="Item name" />
        <TextField
          label="Invalid example"
          value={invalid}
          onChange={setInvalid}
          error={invalid ? null : 'This field is required'}
        />
        <MeasureInput label="Width" unit="cm" value={measure} onChange={setMeasure} />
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
        <SelectField
          label="Category"
          value={category}
          onChange={setCategory}
          options={[
            { value: 'home', label: 'Home' },
            { value: 'office', label: 'Office' },
          ]}
        />
        <RangeField
          label="Capacity"
          value={range}
          min={0}
          max={100}
          valueText={`${range}%`}
          onChange={setRange}
        />
        <CheckboxField
          label="Fragile"
          description="Handle with care"
          checked={checked}
          onChange={setChecked}
        />
        <SwitchField label="Notifications" checked={enabled} onChange={setEnabled} />
        <SwitchField label="Unavailable" checked={false} onChange={setEnabled} disabled />
        <IconToggle
          checked={complete}
          onChange={setComplete}
          checkedLabel="Packed"
          uncheckedLabel="Not packed"
          description="Packing status"
        />
        <QuantityStepper
          value={quantity}
          onDecrease={() => setQuantity((n) => Math.max(1, n - 1))}
          onIncrease={() => setQuantity((n) => n + 1)}
          decreaseLabel="Decrease quantity"
          increaseLabel="Increase quantity"
          decreaseDisabled={quantity <= 1}
        />
        <FileButton accept="image/*" onSelect={(file) => setFileName(file.name)}>
          Choose image
        </FileButton>
        {fileName}
        <Button>Submit</Button>
      </Form>
    </Stack>
  );
}
