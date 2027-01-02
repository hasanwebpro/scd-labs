import type { ProductDetailDTO, VariantDTO } from '@temo/shared';
import { cn } from '../../lib/utils';

/** Resolves option selections (e.g. Color + Size) to a concrete SKU, disabling sold-out combinations. */
export function findVariant(p: ProductDetailDTO, sel: Record<string, string>): VariantDTO | undefined {
  return p.variants.find((v) => p.options.every((o) => v.attributes[o.name] === sel[o.name]));
}
export function defaultSelection(p: ProductDetailDTO): Record<string, string> {
  const v = p.variants.find((x) => x.id === p.defaultVariantId) ?? p.variants[0];
  return v ? { ...v.attributes } : {};
}

export function VariantPicker({ product, selection, onChange }: { product: ProductDetailDTO; selection: Record<string, string>; onChange: (s: Record<string, string>) => void }) {
  return (
    <div className="space-y-4">
      {product.options.map((opt) => (
        <div key={opt.name}>
          <div className="mb-2 text-[14px]"><span className="font-semibold">{opt.name}</span>: <span className="text-[#555]">{selection[opt.name]}</span></div>
          <div className="flex flex-wrap gap-2">
            {opt.values.map((val) => {
              const candidate = findVariant(product, { ...selection, [opt.name]: val });
              const soldOut = !candidate || candidate.stock === 0;
              const active = selection[opt.name] === val;
              return (
                <button key={val} type="button" onClick={() => onChange({ ...selection, [opt.name]: val })}
                  className={cn('min-w-12 rounded-full border px-4 py-1.5 text-[13px] transition', active ? 'border-ink bg-white font-semibold ring-1 ring-ink' : 'border-[#d9d9d9] hover:border-ink', soldOut && 'text-[#bbb] line-through')}>
                  {val}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
