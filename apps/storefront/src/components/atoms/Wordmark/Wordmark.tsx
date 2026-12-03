import { cn } from '@/lib/utils';

/** Text wordmark: Bodoni Moda, written in capitals (not text-transform: it must read CARSIPAZAR with lang="tr" too), letter-spacing -0.01em. Replaces the old logo image. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn('font-display font-medium leading-none tracking-[-0.01em]', className)}
      data-testid="wordmark"
    >
      CARSIPAZAR
    </span>
  );
}
