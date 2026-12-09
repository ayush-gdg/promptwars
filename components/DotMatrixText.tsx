import { dotMatrixText } from '@/lib/dotMatrix';

export function DotMatrixText({
  text,
  size = 28,
  className = '',
}: {
  text: string;
  size?: number;
  className?: string;
}) {
  const characters = dotMatrixText(text || '?');
  const columns = characters.length * 6 - 1;
  const width = (size * columns) / 7;

  return (
    <svg
      className={`dot-matrix-text ${className}`}
      viewBox={`0 0 ${columns} 7`}
      width={width}
      height={size}
      role="img"
      aria-label={text}
      style={{ maxWidth: '100%', height: 'auto' }}
    >
      {characters.flatMap((glyph, charIndex) =>
        glyph.flatMap((row, y) =>
          row
            .split('')
            .map((bit, x) =>
              bit === '1' ? (
                <circle
                  key={`${charIndex}-${x}-${y}`}
                  cx={charIndex * 6 + x + 0.5}
                  cy={y + 0.5}
                  r={0.38}
                  fill="currentColor"
                />
              ) : null,
            ),
        ),
      )}
    </svg>
  );
}
