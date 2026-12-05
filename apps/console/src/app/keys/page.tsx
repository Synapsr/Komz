import React, { Suspense } from 'react';
import { KeysDashboard } from '@/components/KeysDashboard';

export default function KeysPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-[18px] bg-[var(--surface)]" />}>
      <KeysDashboard />
    </Suspense>
  );
}
