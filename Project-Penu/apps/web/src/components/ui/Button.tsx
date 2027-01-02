import { forwardRef, type ButtonHTMLAttributes } from 'react';
import { cn } from '../../lib/utils';
import { Spinner } from './Feedback';

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'dark';
type Size = 'sm' | 'md' | 'lg';

const variants: Record<Variant, string> = {
  primary: 'bg-brand text-white hover:bg-brand-dark disabled:bg-[#fcc293]',
  secondary: 'bg-brand-soft text-brand hover:bg-[#ffe6d1]',
  outline: 'border border-[#cfcfcf] bg-white text-ink hover:border-ink',
  ghost: 'text-ink hover:bg-[#f4f4f4]',
  danger: 'bg-danger text-white hover:bg-[#c41a1a]',
  dark: 'bg-ink text-white hover:bg-black',
};
const sizes: Record<Size, string> = { sm: 'h-8 px-3 text-[13px]', md: 'h-10 px-5 text-[14px]', lg: 'h-12 px-7 text-[16px]' };

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> { variant?: Variant; size?: Size; loading?: boolean; block?: boolean }

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'primary', size = 'md', loading, block, className, children, disabled, ...rest }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn('inline-flex items-center justify-center gap-2 rounded-full font-semibold transition-colors disabled:opacity-70', variants[variant], sizes[size], block && 'w-full', className)}
      {...rest}
    >
      {loading && <Spinner className="h-4 w-4" />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
