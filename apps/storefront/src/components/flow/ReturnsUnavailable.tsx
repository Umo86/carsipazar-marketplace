import Link from 'next/link';

export function ReturnsUnavailable() {
  return (
    <div data-testid="returns-unavailable">
      <h1 className="heading-lg" data-testid="returns-heading">
        Returns
      </h1>
      <p className="mt-3 max-w-prose text-soft">Returns are arranged with the shop; this page is not available yet.</p>
      <Link href="/help/returns" className="btn btn-secondary mt-6">
        Read about returns
      </Link>
    </div>
  );
}
