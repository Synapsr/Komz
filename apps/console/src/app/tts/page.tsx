import React, { Suspense } from 'react';
import { TtsStudio } from '@/components/TtsStudio';

export default function TtsPage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-[18px] bg-[var(--surface)]" />}>
      <TtsStudio />
    </Suspense>
  );
}
