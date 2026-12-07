import React, { Suspense } from 'react';
import { TranslateStudio } from '@/components/TranslateStudio';

export default function TranslatePage() {
  return (
    <Suspense fallback={<div className="h-64 animate-pulse rounded-[18px] bg-[var(--surface)]" />}>
      <TranslateStudio />
    </Suspense>
  );
}
