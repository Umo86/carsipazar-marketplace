import { cn } from '@/lib/utils';

/** Text wordmark: Bodoni Moda, upper case, letter-spacing -0.01em. Replaces the old logo image. */
export function Wordmark({ className }: { className?: string }) {
  return (
    <span
      className={cn('font-display font-medium uppercase leading-none tracking-[-0.01em]', className)}
      data-testid="wordmark"
    >
      CARSIPAZAR
    </span>
  );
}
