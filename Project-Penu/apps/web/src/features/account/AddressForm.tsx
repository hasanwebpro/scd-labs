import { addressSchema, type AddressDTO } from '@temo/shared';
import { useState, type FormEvent } from 'react';
import { Button } from '../../components/ui/Button';
import { Checkbox, Field, Input } from '../../components/ui/Form';

export type AddressInput = Omit<AddressDTO, 'id' | 'isDefault'> & { isDefault?: boolean };
const EMPTY: AddressInput = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', postalCode: '', country: 'United States', isDefault: false };

/** Reusable address form (checkout + address book) validated with the shared schema. */
export function AddressForm({ initial, onSubmit, submitLabel = 'Save address', busy }: { initial?: Partial<AddressInput>; onSubmit: (a: AddressInput) => void; submitLabel?: string; busy?: boolean }) {
  const [a, setA] = useState<AddressInput>({ ...EMPTY, ...initial, line2: initial?.line2 ?? '' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const f = (k: keyof AddressInput) => ({ value: String(a[k] ?? ''), onChange: (e: React.ChangeEvent<HTMLInputElement>) => setA({ ...a, [k]: e.target.value }), invalid: !!errors[k] });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const r = addressSchema.safeParse(a);
    if (!r.success) return setErrors(Object.fromEntries(r.error.issues.map((i) => [String(i.path[0]), i.message])));
    setErrors({});
    onSubmit({ ...r.data, line2: r.data.line2 || null } as AddressInput);
  };
  return (
    <form onSubmit={submit} className="grid grid-cols-2 gap-3" noValidate>
      <Field label="Full name" error={errors.fullName}><Input autoComplete="name" {...f('fullName')} /></Field>
      <Field label="Phone number" error={errors.phone}><Input autoComplete="tel" {...f('phone')} /></Field>
      <Field className="col-span-2" label="Street address" error={errors.line1}><Input autoComplete="address-line1" {...f('line1')} /></Field>
      <Field className="col-span-2" label="Apt, suite, unit (optional)"><Input autoComplete="address-line2" {...f('line2')} /></Field>
      <Field label="City" error={errors.city}><Input autoComplete="address-level2" {...f('city')} /></Field>
      <Field label="State / Province" error={errors.state}><Input autoComplete="address-level1" {...f('state')} /></Field>
      <Field label="ZIP / Postal code" error={errors.postalCode}><Input autoComplete="postal-code" {...f('postalCode')} /></Field>
      <Field label="Country" error={errors.country}><Input autoComplete="country-name" {...f('country')} /></Field>
      <Checkbox className="col-span-2" checked={!!a.isDefault} onChange={(v) => setA({ ...a, isDefault: v })} label="Set as default address" />
      <Button type="submit" className="col-span-2" loading={busy}>{submitLabel}</Button>
    </form>
  );
}
