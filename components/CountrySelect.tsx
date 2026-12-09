'use client';

import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Globe2 } from 'lucide-react';
import type { Country } from '@/lib/countries';

export function CountrySelect({
  countries,
  value,
  onChange,
  disabled = false,
}: {
  countries: Country[];
  value: string;
  onChange: (code: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const selectedIndex = Math.max(
    0,
    countries.findIndex((c) => c.code === value),
  );

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setHighlight(selectedIndex);
    listRef.current
      ?.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const commit = (index: number) => {
    const country = countries[index];
    if (!country) return;
    onChange(country.code);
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
    if (event.key === 'Escape') {
      event.preventDefault();
      setOpen(false);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = Math.min(countries.length - 1, highlight + 1);
      setHighlight(next);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const next = Math.max(0, highlight - 1);
      setHighlight(next);
      listRef.current
        ?.querySelector<HTMLElement>(`[data-index="${next}"]`)
        ?.scrollIntoView({ block: 'nearest' });
    } else if (event.key === 'Home') {
      event.preventDefault();
      setHighlight(0);
    } else if (event.key === 'End') {
      event.preventDefault();
      setHighlight(countries.length - 1);
    } else if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      commit(highlight);
    }
  };

  const selected = countries[selectedIndex];

  return (
    <div className="relative" ref={rootRef} onKeyDown={onKeyDown}>
      <button
        type="button"
        className="m3-field country-trigger"
        data-filled="true"
        data-icon="true"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Country"
        onClick={() => setOpen((current) => !current)}
      >
        <Globe2 size={18} strokeWidth={1.75} />
        <span className="field-label-float">Country</span>
        <span className="country-value">
          {selected
            ? `${selected.name} — ${selected.currency}`
            : 'Choose a country'}
        </span>
        <ChevronDown
          size={20}
          strokeWidth={1.75}
          className={`country-chevron ${open ? 'country-chevron-open' : ''}`}
        />
      </button>

      {open && (
        <div
          className="m3-menu"
          role="listbox"
          aria-label="Countries"
          ref={listRef}
        >
          {countries.map((country, index) => (
            <button
              key={country.code}
              type="button"
              role="option"
              aria-selected={country.code === value}
              data-index={index}
              className={`m3-menu-item ${index === highlight ? 'm3-menu-item-active' : ''}`}
              onMouseEnter={() => setHighlight(index)}
              onClick={() => commit(index)}
            >
              <Globe2 size={18} strokeWidth={1.75} />
              <span className="flex-1 text-left">{country.name}</span>
              <span className="num text-muted text-xs">{country.currency}</span>
              {country.code === value && <Check size={18} strokeWidth={2} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
