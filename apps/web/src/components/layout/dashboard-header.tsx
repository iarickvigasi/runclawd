'use client';

import { UserButton } from '@clerk/nextjs';

export function DashboardHeader() {
  return (
    <header className="flex h-16 items-center justify-between border-b px-6">
      <div />
      <UserButton afterSignOutUrl="/" />
    </header>
  );
}
