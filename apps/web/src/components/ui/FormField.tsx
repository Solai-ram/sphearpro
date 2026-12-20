import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';

export interface FormFieldProps {
  label?: ReactNode;
  htmlFor?: string;
  required?: boolean;
  hint?: ReactNode;
  error?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function FormField({
  label,
  htmlFor,
  required,
  hint,
  error,
  children,
  className,
}: FormFieldProps) {
  return (
    <div className={cn('space-y-1', className)}>
      {label && (
        <label
          htmlFor={htmlFor}
          className="block text-xs font-medium leading-4"
          style={{ color: 'var(--muted)' }}
        >
          {label}
          {required && <span className="ml-0.5" style={{ color: 'var(--danger)' }}>*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-[11px] font-medium leading-snug" role="alert" style={{ color: 'var(--danger)' }}>
          {error}
        </p>
      ) : hint ? (
        <p className="text-[11px] leading-snug" style={{ color: 'var(--muted)' }}>
          {hint}
        </p>
      ) : null}
    </div>
  );
}

