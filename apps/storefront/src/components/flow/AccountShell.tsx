import { UserNavigation } from '@/components/molecules/UserNavigation/UserNavigation';

/** Frame for every account page: side navigation and a content column. Each page brings its own h1. */
export function AccountShell({ children, testId }: { children: React.ReactNode; testId?: string }) {
  return (
    <main className="wrap py-8 md:py-12" data-testid={testId}>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[220px_minmax(0,1fr)] lg:gap-16">
        <UserNavigation />
        <div className="min-w-0">{children}</div>
      </div>
    </main>
  );
}
