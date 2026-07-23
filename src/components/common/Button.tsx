import type { ButtonHTMLAttributes, ReactNode } from 'react';

const variants = {
  primary:
    'bg-primary text-white hover:bg-primary/90 shadow-[0_0_24px_rgba(59,130,246,0.35)]',
  secondary: 'bg-surface-bright text-on-surface hover:bg-border/40 border border-border',
  ghost: 'bg-transparent text-muted hover:text-on-surface hover:bg-surface-variant',
} as const;

export function Button({
  variant = 'primary',
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: keyof typeof variants;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`inline-flex items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}
