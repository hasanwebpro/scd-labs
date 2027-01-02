import { Minus, Plus, X } from 'lucide-react';
import { forwardRef, useEffect, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '../../lib/utils';

export const Field = ({ label, error, hint, children, className }: { label?: string; error?: string; hint?: string; children: ReactNode; className?: string }) => (
  <label className={cn('block', className)}>
    {label && <span className="label">{label}</span>}
    {children}
    {error ? <span className="mt-1 block text-[12px] text-danger">{error}</span> : hint ? <span className="mt-1 block text-[12px] text-muted">{hint}</span> : null}
  </label>
);

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & { invalid?: boolean }>(({ className, invalid, ...p }, ref) => (
  <input ref={ref} className={cn('input', invalid && 'border-danger', className)} {...p} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...p }, ref) => (
  <textarea ref={ref} className={cn('input h-auto min-h-[90px] py-2', className)} {...p} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...p }, ref) => (
  <select ref={ref} className={cn('input pr-8', className)} {...p}>{children}</select>
));
Select.displayName = 'Select';

export const Checkbox = ({ checked, onChange, label, className, round }: { checked: boolean; onChange: (v: boolean) => void; label?: ReactNode; className?: string; round?: boolean }) => (
  <label className={cn('inline-flex cursor-pointer items-center gap-2 select-none', className)}>
    {round ? (
      <>
        {/* Round black check used in the cart, as on the original site. */}
        <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span aria-hidden className={cn('grid h-[22px] w-[22px] shrink-0 place-items-center rounded-full border-2 peer-focus-visible:ring-2 peer-focus-visible:ring-brand', checked ? 'border-black bg-black text-white' : 'border-[#bbb] bg-white')}>
          {checked && <svg viewBox="0 0 12 12" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.2 5 8.6l4.6-5" /></svg>}
        </span>
      </>
    ) : <input type="checkbox" className="h-[18px] w-[18px] cursor-pointer accent-[#f26a1b]" checked={checked} onChange={(e) => onChange(e.target.checked)} />}
    {label}
  </label>
);

export function QuantityStepper({ value, min = 1, max = 99, onChange, disabled }: { value: number; min?: number; max?: number; onChange: (v: number) => void; disabled?: boolean }) {
  return (
    <div className="inline-flex h-8 items-center rounded-full border border-[#d9d9d9]">
      <button type="button" aria-label="Decrease quantity" className="grid h-8 w-8 place-items-center disabled:opacity-30" disabled={disabled || value <= min} onClick={() => onChange(value - 1)}><Minus size={14} /></button>
      <span className="w-8 text-center text-[14px] font-semibold tabular-nums">{value}</span>
      <button type="button" aria-label="Increase quantity" className="grid h-8 w-8 place-items-center disabled:opacity-30" disabled={disabled || value >= max} onClick={() => onChange(value + 1)}><Plus size={14} /></button>
    </div>
  );
}

export function Modal({ open, onClose, title, children, width = 'max-w-lg', footer }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; width?: string; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div role="dialog" aria-modal="true" className={cn('animate-pop flex max-h-[92vh] w-full flex-col rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl', width)}>
        <div className="flex items-center justify-between border-b border-line px-5 py-3">
          <div className="text-[16px] font-bold">{title}</div>
          <button aria-label="Close" className="grid h-8 w-8 place-items-center rounded-full hover:bg-[#f2f2f2]" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
      </div>
    </div>,
    document.body,
  );
}
