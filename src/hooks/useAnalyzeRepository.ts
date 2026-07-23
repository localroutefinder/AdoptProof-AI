import { useMutation } from '@tanstack/react-query';
import { analyzeRepository } from '@/api/analysisApi';
import type { AnalyzeRequest } from '@/types/analysis';

export function useAnalyzeRepository() {
  return useMutation({
    mutationFn: (payload: AnalyzeRequest) => analyzeRepository(payload),
  });
}
