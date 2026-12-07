'use client';

import { useRef, useState } from 'react';
import { ArrowRight, Compass } from 'lucide-react';
import { DotMatrixText } from './DotMatrixText';
import { ThemeToggle } from './ThemeToggle';

export function NameGate({
  name,
  onNameChange,
  onContinue,
  onDemo,
}: {
  name: string;
  onNameChange: (value: string) => void;
  onContinue: (code: string) => void;
  onDemo: () => void;
}) {
  const [code, setCode] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="gate-shell">
      <section className="gate-hero">
        <span className="gate-hero-mark" aria-hidden="true">
          <DotMatrixText text="TripSplit" size={26} className="gate-mark-glyph" />
        </span>
        <h2>WELCOME</h2>
        <p>Plan the route together, track costs as you go, and settle with the shortest list of payments.</p>
      </section>

      <div className="gate-card">
        <div className="gate-top">
          <div className="gate-top-row">
            <span className="gate-mark" aria-hidden="true">
              <DotMatrixText text="TripSplit" size={17} className="gate-wordmark" />
            </span>
            <button type="button" className="gate-signup" onClick={onDemo}>
              <Compass size={16} strokeWidth={1.75} /> Demo trip
            </button>
          </div>
          <h1 className="gate-title">Welcome</h1>
          <svg className="gate-wave" viewBox="0 0 390 90" preserveAspectRatio="none" aria-hidden="true">
            <path fill="#ffffff" d="M0 34C58 76 126 14 198 46C272 78 332 24 390 54V90H0Z" />
          </svg>
        </div>

        <div className="gate-body">
          <input
            id="gate-name"
            ref={inputRef}
            className="gate-input"
            value={name}
            onChange={(event) => onNameChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onContinue(code);
            }}
            placeholder="Your name"
            aria-label="Your name"
            autoComplete="name"
          />

          <input
            id="gate-code"
            className="gate-input"
            placeholder="Invite code (optional)"
            aria-label="Invite code (optional)"
            value={code}
            onChange={(event) => setCode(event.target.value.toUpperCase())}
            onKeyDown={(event) => {
              if (event.key === 'Enter') onContinue(code);
            }}
            autoComplete="off"
          />

          <div className="gate-cta">
            <button type="button" className="gate-cta-inner" onClick={() => onContinue(code)}>
              Continue <ArrowRight size={18} strokeWidth={1.75} />
            </button>
          </div>

          <div className="gate-divider">or explore</div>

          <div className="gate-actions">
            <button type="button" className="gate-icon-btn" onClick={onDemo} aria-label="Open demo trip" title="Demo trip">
              <Compass size={20} strokeWidth={1.75} />
            </button>
            <ThemeToggle />
          </div>
        </div>

        <div className="gate-home-indicator" aria-hidden="true" />
      </div>
    </div>
  );
}
