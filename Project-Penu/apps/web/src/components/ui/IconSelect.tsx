import { Glyph } from './Glyph';

/** Stored icon keys offered to the admin, shown by name. */
const CHOICES: [key: string, name: string][] = [
  ['shopping-bag', 'Shopping bag'], ['shirt', 'Clothing'], ['footprints', 'Shoes'], ['house', 'Home'], ['headphones', 'Audio'], ['smartphone', 'Phone'], ['laptop', 'Computer'],
  ['sparkles', 'Beauty'], ['gem', 'Jewelry'], ['luggage', 'Luggage'], ['puzzle', 'Toys'], ['volleyball', 'Sports'], ['dog', 'Pets'], ['notebook', 'Office'],
  ['car', 'Car'], ['baby', 'Baby'], ['tool-case', 'Tools'], ['sprout', 'Garden'], ['gift', 'Gift'], ['zap', 'Deal'],
];

export function IconSelect({ label, value, onChange }: { label: string; value: string; onChange: (key: string) => void }) {
  const known = CHOICES.some(([key]) => key === value);
  return (
    <span className="flex items-center gap-2">
      <span className="grid h-9 w-9 place-items-center rounded-lg bg-brand-soft text-brand"><Glyph name={value || 'shopping-bag'} size={20} /></span>
      <select aria-label={label} className="rounded-lg border border-line bg-white px-2 py-2 text-[14px]" value={value} onChange={(e) => onChange(e.target.value)}>
        {!known && <option value={value}>Current icon</option>}
        {CHOICES.map(([key, name]) => <option key={key} value={key}>{name}</option>)}
      </select>
    </span>
  );
}
