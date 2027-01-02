import { cardSchema, type PaymentInput, type PaymentMethod } from '@temo/shared';
import { Banknote, CreditCard, ShieldCheck, Wallet } from 'lucide-react';
import { useState } from 'react';
import { Field, Input } from '../../components/ui/Form';
import { cn, formatMoney } from '../../lib/utils';

export interface PaymentState { method: PaymentMethod; card: { number: string; expiry: string; cvc: string; name: string } }
export const initialPayment: PaymentState = { method: 'CARD', card: { number: '', expiry: '', cvc: '', name: '' } };

/** Converts the form state into the API payment payload; returns field errors instead when invalid. */
export function toPaymentInput(s: PaymentState): { input?: PaymentInput; errors?: Record<string, string> } {
  if (s.method !== 'CARD') return { input: { method: s.method } as PaymentInput };
  const [mm, yy] = s.card.expiry.split('/').map((x) => x.trim());
  const r = cardSchema.safeParse({ number: s.card.number, expMonth: mm, expYear: yy ? (yy.length === 2 ? `20${yy}` : yy) : '', cvc: s.card.cvc, name: s.card.name });
  if (!r.success) return { errors: Object.fromEntries(r.error.issues.map((i) => [i.path[0] === 'expMonth' || i.path[0] === 'expYear' ? 'expiry' : String(i.path[0]), i.path[0] === 'expMonth' || i.path[0] === 'expYear' ? 'Use MM/YY' : i.message])) };
  return { input: { method: 'CARD', card: r.data } };
}

const fmtCard = (v: string) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const fmtExp = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

export function PaymentMethodForm({ value, onChange, errors, creditBalance, total }: { value: PaymentState; onChange: (v: PaymentState) => void; errors: Record<string, string>; creditBalance: number; total: number }) {
  const [showTest, setShowTest] = useState(false);
  const options: { m: PaymentMethod; icon: typeof CreditCard; label: string; sub: string; disabled?: boolean }[] = [
    { m: 'CARD', icon: CreditCard, label: 'Credit / debit card', sub: 'Visa, Mastercard, Amex, Discover' },
    { m: 'CREDIT_BALANCE', icon: Wallet, label: 'Penu credit balance', sub: `Available: ${formatMoney(creditBalance)}`, disabled: creditBalance < total },
    { m: 'COD', icon: Banknote, label: 'Cash on delivery', sub: 'Pay the courier when your order arrives' },
  ];
  const set = (k: keyof PaymentState['card'], v: string) => onChange({ ...value, card: { ...value.card, [k]: v } });
  return (
    <div className="space-y-2">
      {options.map(({ m, icon: I, label, sub, disabled }) => (
        <label key={m} className={cn('flex cursor-pointer items-center gap-3 rounded-xl border p-3', value.method === m ? 'border-ink ring-1 ring-ink' : 'border-line', disabled && 'cursor-not-allowed opacity-50')}>
          <input type="radio" name="payment" className="accent-[#f26a1b]" disabled={disabled} checked={value.method === m} onChange={() => onChange({ ...value, method: m })} />
          <I size={20} /><div className="min-w-0"><div className="font-semibold">{label}</div><div className="text-[12px] text-muted">{sub}{disabled && ' — not enough for this order'}</div>
            {m === 'CARD' && (
              <div className="mt-1.5">
                <div className="flex flex-wrap gap-1">{['VISA', 'Mastercard', 'AMEX', 'Discover'].map((b) => <span key={b} className="rounded-[3px] border border-[#ddd] bg-white px-1.5 text-[11px] font-bold leading-5 text-[#1a3d8f]">{b}</span>)}</div>
                <div className="mt-1 flex items-center gap-1 text-[12px] text-trust"><ShieldCheck size={13} fill="currentColor" className="[&>path:last-child]:text-white" />Penu protects your card information</div>
              </div>
            )}
          </div>
        </label>
      ))}
      {value.method === 'CARD' && (
        <div className="grid grid-cols-2 gap-3 rounded-xl bg-[#fafafa] p-3">
          <Field className="col-span-2" label="Card number" error={errors.number}><Input inputMode="numeric" autoComplete="cc-number" placeholder="1234 5678 9012 3456" value={value.card.number} onChange={(e) => set('number', fmtCard(e.target.value))} invalid={!!errors.number} /></Field>
          <Field label="Expiry (MM/YY)" error={errors.expiry}><Input inputMode="numeric" autoComplete="cc-exp" placeholder="12/29" value={value.card.expiry} onChange={(e) => set('expiry', fmtExp(e.target.value))} invalid={!!errors.expiry} /></Field>
          <Field label="CVC" error={errors.cvc}><Input inputMode="numeric" autoComplete="cc-csc" placeholder="123" maxLength={4} value={value.card.cvc} onChange={(e) => set('cvc', e.target.value.replace(/\D/g, ''))} invalid={!!errors.cvc} /></Field>
          <Field className="col-span-2" label="Name on card" error={errors.name}><Input autoComplete="cc-name" value={value.card.name} onChange={(e) => set('name', e.target.value)} invalid={!!errors.name} /></Field>
          <div className="col-span-2 rounded-lg border border-dashed border-[#f0b27a] bg-brand-soft p-2 text-[12px] text-[#8a4b00]">
            <b>Demo payment processor</b> — no real charge is made. <button type="button" className="underline" onClick={() => setShowTest((s) => !s)}>{showTest ? 'Hide' : 'Show'} test cards</button>
            {showTest && (
              <ul className="mt-1 space-y-0.5 font-mono">
                {[['4242 4242 4242 4242', 'approved'], ['4000 0000 0000 0002', 'declined'], ['4000 0000 0000 9995', 'insufficient funds']].map(([n, r]) => (
                  <li key={n}><button type="button" className="underline" onClick={() => onChange({ ...value, card: { number: n, expiry: '12/30', cvc: '123', name: value.card.name || 'Demo Shopper' } })}>{n}</button> → {r}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
