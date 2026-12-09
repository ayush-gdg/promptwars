import type { CSSProperties } from 'react';

const PETALS = Array.from({ length: 26 }, (_, index) => {
  const seed = (index * 47) % 101;
  return {
    left: (index * 37 + seed) % 100,
    delay: -((index * 1.7) % 18),
    duration: 9 + (seed % 7),
    size: 7 + (seed % 6),
    drift: ((index % 2 ? 1 : -1) * (30 + (seed % 70))),
  };
});

export function SakuraRain() {
  return (
    <div className="sakura-rain" aria-hidden="true">
      {PETALS.map((petal, index) => (
        <span
          key={index}
          className="sakura-petal"
          style={
            {
              left: `${petal.left}%`,
              width: petal.size,
              height: petal.size,
              animationDelay: `${petal.delay}s`,
              animationDuration: `${petal.duration}s`,
              '--sakura-drift': `${petal.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}
