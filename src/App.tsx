import { useState } from 'react';
import { AppShell } from '@/components/common/AppShell';
import { AnalyzerPage } from '@/pages/AnalyzerPage';
import { MethodologyPage } from '@/pages/MethodologyPage';

export default function App() {
  const [page, setPage] = useState<'analyze' | 'methodology'>('analyze');

  return (
    <AppShell page={page} onNavigate={setPage}>
      {page === 'analyze' ? <AnalyzerPage /> : <MethodologyPage />}
    </AppShell>
  );
}
