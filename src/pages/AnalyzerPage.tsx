import { AnalyzerForm, type AnalyzerFormValues } from '@/components/analyzer/ProjectContextForm';
import { ReportView } from '@/components/report/ReportView';
import { useAnalyzeRepository } from '@/hooks/useAnalyzeRepository';
import { AnalyzeApiError } from '@/api/analysisApi';

export function AnalyzerPage() {
  const mutation = useAnalyzeRepository();

  function onSubmit(values: AnalyzerFormValues) {
    mutation.mutate({
      repositoryUrl: values.repositoryUrl,
      projectContext: values.projectContext,
      additionalConstraints: values.additionalConstraints || '',
    });
  }

  if (mutation.data) {
    return (
      <ReportView
        report={mutation.data}
        onReset={() => mutation.reset()}
      />
    );
  }

  const err = mutation.error;
  let errorTitle: string | undefined;
  let errorMessage: string | undefined;
  if (err instanceof AnalyzeApiError) {
    errorTitle = `${err.status} · ${err.code}`;
    errorMessage = err.message;
  } else if (err) {
    errorTitle = 'Request failed';
    errorMessage = err instanceof Error ? err.message : 'Unknown error';
  }

  return (
    <AnalyzerForm
      busy={mutation.isPending}
      errorTitle={errorTitle}
      errorMessage={errorMessage}
      onSubmit={onSubmit}
    />
  );
}
