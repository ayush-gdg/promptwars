'use client';

import { useState, type InputHTMLAttributes } from 'react';
import { Eye, EyeOff } from 'lucide-react';

type Props = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  error?: string;
  hint?: string;
};

export function PasswordField({
  label,
  error,
  hint,
  className = '',
  ...props
}: Props) {
  const [visible, setVisible] = useState(false);
  const filled = Boolean(props.value) || Boolean(props.defaultValue);

  return (
    <div className="block">
      <div
        className="m3-field"
        data-filled={filled}
        data-label="true"
        data-icon="false"
      >
        <span className="field-label-float">{label}</span>
        <input
          className={`field password-field ${className}`}
          type={visible ? 'text' : 'password'}
          aria-label={label}
          aria-invalid={Boolean(error)}
          {...props}
        />
        <button
          type="button"
          className="password-toggle"
          onClick={() => setVisible((current) => !current)}
          aria-label={visible ? `Hide ${label}` : `Show ${label}`}
          title={visible ? 'Hide password' : 'Show password'}
        >
          {visible ? (
            <EyeOff size={18} strokeWidth={1.75} />
          ) : (
            <Eye size={18} strokeWidth={1.75} />
          )}
        </button>
      </div>
      {error && <span className="field-error">{error}</span>}
      {!error && hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}
