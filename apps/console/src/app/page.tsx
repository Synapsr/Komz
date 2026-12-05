import React, { Suspense } from 'react';
import { SttStudio } from '@/components/SttStudio';

export default function HomePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-[18px] bg-[var(--surface)]" />}>
      <SttStudio />
    </Suspense>
  );
}
