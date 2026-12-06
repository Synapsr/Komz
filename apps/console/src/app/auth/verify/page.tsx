import React, { Suspense } from 'react';
import { AuthVerifyView } from '@/components/AuthVerifyView';

export default function AuthVerifyPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--bg)]" />}>
      <AuthVerifyView />
    </Suspense>
  );
}
