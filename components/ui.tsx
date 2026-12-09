'use client';

import {
  Children,
  createContext,
  isValidElement,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { CalendarDays, Check, ChevronDown, X } from 'lucide-react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'solid' | 'outline' | 'signal';
  size?: 'normal' | 'small';
};

export function Button({
  variant = 'solid',
  size = 'normal',
  className = '',
  ...props
}: ButtonProps) {
  const classes = [
    'btn',
    variant === 'outline' ? 'btn-outline' : '',
    variant === 'signal' ? 'btn-signal' : '',
    size === 'small' ? 'btn-small' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');
  return <button className={classes} {...props} />;
}

type FieldBase = {
  label?: string;
  error?: string;
  hint?: string;
  icon?: ReactNode;
};

type FieldProps = InputHTMLAttributes<HTMLInputElement> & FieldBase;

const hasValue = (value: unknown) =>
  value !== undefined && value !== null && String(value).length > 0;

export function Field({
  label,
  error,
  hint,
  icon,
  className = '',
  ...props
}: FieldProps) {
  // Date/time inputs always render native text (e.g. mm/dd/yyyy), so the
  // floating label must stay out of the way even before a value is chosen.
  const isTemporal = ['date', 'datetime-local', 'time'].includes(
    String(props.type),
  );
  const filled =
    hasValue(props.value) || hasValue(props.defaultValue) || isTemporal;
  const leadingIcon =
    icon ?? (isTemporal ? <CalendarDays size={18} strokeWidth={1.75} /> : null);
  return (
    <div className="block">
      <div
        className="m3-field"
        data-filled={filled}
        data-icon={Boolean(leadingIcon)}
        data-label={Boolean(label)}
      >
        {leadingIcon}
        {label && <span className="field-label-float">{label}</span>}
        <input
          className={`field ${className}`}
          aria-label={label}
          aria-invalid={Boolean(error)}
          {...props}
        />
      </div>
      {error && <span className="field-error">{error}</span>}
      {!error && hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function SelectField({
  label,
  error,
  hint,
  icon,
  className = '',
  children,
  compact = false,
  onChange,
  disabled,
  value,
}: SelectHTMLAttributes<HTMLSelectElement> &
  FieldBase & { children: ReactNode; compact?: boolean }) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  // Options arrive as <option> children so existing callers keep their shape.
  const items = useMemo(() => {
    const list: Array<{ value: string; label: ReactNode; disabled: boolean }> =
      [];
    Children.forEach(children, (child) => {
      if (!isValidElement(child)) return;
      const option = child.props as {
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      };
      list.push({
        value: String(option.value ?? ''),
        label: option.children,
        disabled: Boolean(option.disabled),
      });
    });
    return list;
  }, [children]);

  const selectedIndex = Math.max(
    0,
    items.findIndex((item) => item.value === String(value ?? '')),
  );
  const [highlight, setHighlight] = useState(selectedIndex);
  const selected = items[selectedIndex];

  useEffect(() => {
    if (!open) return;
    setHighlight(selectedIndex);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open, selectedIndex]);

  const commit = (index: number) => {
    const item = items[index];
    if (!item || item.disabled) return;
    // Callers expect a change event, exactly like the native select did.
    onChange?.({
      target: { value: item.value },
    } as unknown as React.ChangeEvent<HTMLSelectElement>);
    setOpen(false);
  };

  const onKeyDown = (event: React.KeyboardEvent) => {
    if (disabled) return;
    if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(event.key)) {
      event.preventDefault();
      setOpen(true);
      return;
    }
    if (!open) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setHighlight((current) => Math.min(items.length - 1, current + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setHighlight((current) => Math.max(0, current - 1));
    } else if (event.key === 'Home') {
      event.preventDefault();
      setHighlight(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setHighlight(items.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      commit(highlight);
    }
  };

  return (
    <div className="block">
      <div className="relative" ref={rootRef} onKeyDown={onKeyDown}>
        <button
          type="button"
          className={`m3-field country-trigger ${compact ? 'country-trigger-compact' : ''} ${className}`}
          data-filled="true"
          data-icon={Boolean(icon)}
          disabled={disabled}
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-label={label}
          onClick={() => setOpen((current) => !current)}
        >
          {icon}
          {label && !compact && (
            <span className="field-label-float">{label}</span>
          )}
          <span className="country-value">{selected?.label ?? ''}</span>
          <ChevronDown
            size={compact ? 16 : 20}
            strokeWidth={1.75}
            className={`country-chevron ${open ? 'country-chevron-open' : ''}`}
          />
        </button>

        {open && (
          <div
            className="m3-menu"
            role="listbox"
            aria-label={label}
            ref={listRef}
          >
            {items.map((item, index) => (
              <button
                key={`${item.value}-${index}`}
                type="button"
                role="option"
                aria-selected={item.value === String(value ?? '')}
                data-index={index}
                disabled={item.disabled}
                className={`m3-menu-item ${index === highlight ? 'm3-menu-item-active' : ''}`}
                onMouseEnter={() => setHighlight(index)}
                onClick={() => commit(index)}
              >
                <span className="flex-1 text-left">{item.label}</span>
                {item.value === String(value ?? '') && (
                  <Check size={18} strokeWidth={2} />
                )}
              </button>
            ))}
          </div>
        )}
      </div>
      {error && <span className="field-error">{error}</span>}
      {!error && hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function TextArea({
  label,
  error,
  hint,
  icon,
  className = '',
  ...props
}: TextareaHTMLAttributes<HTMLTextAreaElement> & FieldBase) {
  const filled = hasValue(props.value) || hasValue(props.defaultValue);
  return (
    <div className="block">
      <div
        className="m3-field"
        data-filled={filled}
        data-icon={Boolean(icon)}
        data-label={Boolean(label)}
      >
        {icon}
        {label && <span className="field-label-float">{label}</span>}
        <textarea
          className={`field ${className}`}
          aria-label={label}
          aria-invalid={Boolean(error)}
          {...props}
        />
      </div>
      {error && <span className="field-error">{error}</span>}
      {!error && hint && <span className="field-hint">{hint}</span>}
    </div>
  );
}

export function Tag({
  active = false,
  signal = false,
  className = '',
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  active?: boolean;
  signal?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      className={`tag ${active ? 'tag-active' : ''} ${signal ? 'tag-signal' : ''} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Avatar({
  name,
  colour,
  size = 28,
}: {
  name: string;
  colour: string;
  size?: number;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
  return (
    <span
      className="avatar"
      title={name}
      style={{
        background: colour,
        width: size,
        height: size,
        fontSize: size <= 28 ? 10 : 12,
      }}
    >
      {initials}
    </span>
  );
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  className = '',
  closeButton = true,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
  className?: string;
  closeButton?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;
  // Portal to <body>: ancestors with a transform (page enter animations)
  // otherwise become the containing block and misplace the fixed sheet.
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onClose} aria-hidden="true" />
      <div
        className={`sheet ${className}`}
        role="dialog"
        aria-modal="true"
        aria-label={title}
      >
        <div className="section-head">
          <h2>{title}</h2>
          {closeButton && (
            <button
              className="btn btn-outline btn-icon"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={16} />
            </button>
          )}
        </div>
        {children}
      </div>
    </>,
    document.body,
  );
}

export function Skeleton({
  height = 16,
  width = '100%',
}: {
  height?: number;
  width?: string | number;
}) {
  return <div className="skeleton" style={{ height, width }} />;
}

export function EmptyState({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p className="text-sm" style={{ maxWidth: 420, margin: '0 auto 14px' }}>
        {children}
      </p>
      {action}
    </div>
  );
}

type ToastItem = { id: number; message: string; kind: 'ok' | 'error' };
const ToastContext = createContext<
  (message: string, kind?: 'ok' | 'error') => void
>(() => {});

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, kind: 'ok' | 'error' = 'ok') => {
    const id = Date.now() + Math.random();
    setItems((current) => [...current, { id, message, kind }]);
    setTimeout(
      () => setItems((current) => current.filter((item) => item.id !== id)),
      3200,
    );
  }, []);
  const value = useMemo(() => push, [push]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {items.map((item) => (
        <div
          className="toast"
          data-kind={item.kind}
          role="status"
          key={item.id}
        >
          {item.message}
        </div>
      ))}
    </ToastContext.Provider>
  );
}

export function useToast() {
  return useContext(ToastContext);
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  if (!open || typeof document === 'undefined') return null;
  return createPortal(
    <>
      <div className="sheet-backdrop" onClick={onCancel} aria-hidden="true" />
      <div className="sheet m3-dialog" role="alertdialog" aria-modal="true">
        <div className="section-head">
          <h2>{title}</h2>
        </div>
        <p className="text-sm" style={{ marginBottom: 24 }}>
          {message}
        </p>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button variant="signal" onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </>,
    document.body,
  );
}
