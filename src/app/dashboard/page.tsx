import React from 'react';
import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { DashboardClient } from '@/components/dashboard/DashboardClient';

export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) {
    redirect('/login');
  }

  const navUser = {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
    isFirstTimeUser: user.isFirstTimeUser,
  };

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-canvas)]">
      <SiteNavbar initialUser={navUser} />
      <main className="flex-1">
        <DashboardClient user={navUser} />
      </main>
    </div>
  );
}
