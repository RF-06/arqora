import React from 'react';
import { getCurrentUser } from '@/lib/auth';
import { SiteNavbar } from '@/components/layout/SiteNavbar';
import { LandingPageClient } from '@/components/landing/LandingPageClient';

export default async function HomePage() {
  const user = await getCurrentUser();

  return (
    <div className="min-h-screen flex flex-col">
      <SiteNavbar
        initialUser={
          user
            ? {
                id: user.id,
                email: user.email,
                displayName: user.displayName,
                emailVerifiedAt: user.emailVerifiedAt?.toISOString() ?? null,
              }
            : null
        }
      />
      <main className="flex-1">
        <LandingPageClient isAuthenticated={Boolean(user)} />
      </main>
    </div>
  );
}
