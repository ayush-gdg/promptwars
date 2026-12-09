'use client';

import { useEffect, useState, type MouseEvent } from 'react';
import { Moon, Sun } from 'lucide-react';

type ViewTransitionDocument = Document & {
  startViewTransition?: (callback: () => void) => { finished: Promise<void> };
};

export function ThemeToggle({ className = '' }: { className?: string }) {
  const [dark, setDark] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem('tripsplit.theme');
    const prefersDark = window.matchMedia(
      '(prefers-color-scheme: dark)',
    ).matches;
    setDark(stored ? stored === 'dark' : prefersDark);
  }, []);

  // Theme reveal uses View Transitions where available and a CSS ripple
  // fallback elsewhere. prefers-reduced-motion skips both effects.
  const toggle = (event: MouseEvent<HTMLButtonElement>) => {
    const next = !dark;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    const radius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y),
    );
    const reduceMotion = window.matchMedia(
      '(prefers-reduced-motion: reduce)',
    ).matches;

    const apply = () => {
      document.documentElement.dataset.theme = next ? 'dark' : 'light';
      localStorage.setItem('tripsplit.theme', next ? 'dark' : 'light');
      setDark(next);
    };

    if (reduceMotion) {
      apply();
      return;
    }

    const ripple = document.createElement('div');
    ripple.className = 'theme-ripple';
    ripple.dataset.next = next ? 'dark' : 'light';
    ripple.style.setProperty('--theme-x', `${x}px`);
    ripple.style.setProperty('--theme-y', `${y}px`);
    ripple.style.setProperty('--theme-radius', `${radius}px`);
    document.body.appendChild(ripple);
    ripple.addEventListener('animationend', () => ripple.remove(), {
      once: true,
    });

    const doc = document as ViewTransitionDocument;
    if (doc.startViewTransition) {
      const root = document.documentElement;
      root.style.setProperty('--theme-x', `${x}px`);
      root.style.setProperty('--theme-y', `${y}px`);
      root.style.setProperty('--theme-radius', `${radius}px`);
      root.classList.add('theme-transitioning');
      const transition = doc.startViewTransition(apply);
      void transition.finished.finally(() =>
        root.classList.remove('theme-transitioning'),
      );
      return;
    }

    // Fallback for browsers without View Transitions: an expanding colour
    // disc from the icon, then swap the theme underneath and remove it.
    const overlay = document.createElement('div');
    overlay.className = 'theme-reveal';
    overlay.dataset.next = next ? 'dark' : 'light';
    overlay.style.setProperty('--theme-x', `${x}px`);
    overlay.style.setProperty('--theme-y', `${y}px`);
    overlay.style.setProperty('--theme-radius', `${radius}px`);
    document.body.appendChild(overlay);
    overlay.addEventListener(
      'animationend',
      () => {
        apply();
        overlay.remove();
      },
      { once: true },
    );
    requestAnimationFrame(() => overlay.classList.add('theme-reveal-run'));
  };

  return (
    <button
      type="button"
      className={`theme-toggle ${className}`}
      onClick={toggle}
      aria-label={dark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={dark ? 'Light theme' : 'Dark theme'}
    >
      <span className="theme-icon-wrap" data-dark={dark} aria-hidden="true">
        <Moon
          className="theme-icon theme-icon-moon"
          size={20}
          strokeWidth={1.75}
        />
        <Sun
          className="theme-icon theme-icon-sun"
          size={20}
          strokeWidth={1.75}
        />
      </span>
    </button>
  );
}
