import { useId } from 'react';

type FlagProps = {
  /** Rendered height in px; the width follows the flag's own proportions. */
  height?: number;
  className?: string;
};

const FRAME = { outline: '1px solid #dedede', outlineOffset: '-1px' } as const;

/** United Kingdom (Union Jack, 2:1). Inline SVG: emoji flags do not render on Windows. Decorative, the language name is the label. */
export function FlagUK({ height = 14, className }: FlagProps) {
  const id = useId();
  const clipAll = `${id}-all`;
  const clipDiag = `${id}-diag`;
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 60 30"
      width={height * 2}
      height={height}
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ display: 'block', flexShrink: 0, ...FRAME }}
      data-testid="flag-uk"
    >
      <clipPath id={clipAll}>
        <path d="M0,0 v30 h60 v-30 z" />
      </clipPath>
      <clipPath id={clipDiag}>
        <path d="M30,15 h30 v15 z v15 h-30 z h-30 v-15 z v-15 h30 z" />
      </clipPath>
      <g clipPath={`url(#${clipAll})`}>
        <path d="M0,0 v30 h60 v-30 z" fill="#012169" />
        <path d="M0,0 L60,30 M60,0 L0,30" stroke="#fff" strokeWidth="6" />
        <path d="M0,0 L60,30 M60,0 L0,30" clipPath={`url(#${clipDiag})`} stroke="#C8102E" strokeWidth="4" />
        <path d="M30,0 v30 M0,15 h60" stroke="#fff" strokeWidth="10" />
        <path d="M30,0 v30 M0,15 h60" stroke="#C8102E" strokeWidth="6" />
      </g>
    </svg>
  );
}

/**
 * Turkey (3:2): red #E30A17, white crescent and five-pointed star. Proportions follow the flag law with the flag
 * height as A: crescent outer circle r = A/4, inner circle r = 0.2 A, star circumscribed radius A/8.
 */
export function FlagTR({ height = 14, className }: FlagProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1200 800"
      width={(height * 3) / 2}
      height={height}
      aria-hidden="true"
      focusable="false"
      className={className}
      style={{ display: 'block', flexShrink: 0, ...FRAME }}
      data-testid="flag-tr"
    >
      <rect width="1200" height="800" fill="#E30A17" />
      <circle cx="444" cy="400" r="200" fill="#fff" />
      <circle cx="500" cy="400" r="160" fill="#E30A17" />
      <polygon fill="#fff" points="583.33,400 764.24,458.78 652.43,304.89 652.43,495.11 764.24,341.22" />
    </svg>
  );
}

const FLAGS = { gb: FlagUK, tr: FlagTR } as const;

/** Flag for a site locale code ("gb", "tr"), or nothing for an unknown one. */
export function LocaleFlag({ code, height }: { code: string; height?: number }) {
  const F = (FLAGS as Record<string, (p: FlagProps) => React.ReactElement>)[code];
  return F ? <F height={height} /> : null;
}
