import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/common/Button';
import { AnalysisProgress } from '@/components/analyzer/AnalysisProgress';
import { ErrorPanel } from '@/components/common/ErrorPanel';

const formSchema = z.object({
  repositoryUrl: z.string().min(8, 'Repository URL을 입력하세요'),
  additionalConstraints: z.string().max(1000).optional(),
  projectContext: z.object({
    runtime: z.string().min(1).max(80),
    runtimeVersion: z.string().max(40).nullable(),
    framework: z.string().max(80).nullable(),
    packageManager: z
      .enum(['npm', 'pnpm', 'yarn', 'bun', 'other'])
      .nullable(),
    deploymentTarget: z
      .enum(['vercel', 'netlify', 'aws', 'docker', 'local', 'other'])
      .nullable(),
    commercialUse: z.boolean(),
    allowedLicensePolicy: z.enum([
      'permissive_only',
      'weak_copyleft_ok',
      'any_oss',
      'unknown',
    ]),
    projectCriticality: z.enum(['prototype', 'internal', 'commercial', 'regulated']),
    teamSize: z.enum(['solo', 'small', 'medium', 'large']),
    adoptionGoal: z.string().max(500),
  }),
});

export type AnalyzerFormValues = z.infer<typeof formSchema>;

const EXAMPLES = [
  'https://github.com/TanStack/query',
  'https://github.com/vercel/swr',
  'https://github.com/expressjs/express',
];

const fieldClass =
  'w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-on-surface outline-none transition focus:border-primary focus:shadow-[0_0_0_3px_rgba(59,130,246,0.15)]';
const labelClass = 'mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted';

export function AnalyzerForm({
  busy,
  errorTitle,
  errorMessage,
  onSubmit,
}: {
  busy: boolean;
  errorTitle?: string;
  errorMessage?: string;
  onSubmit: (values: AnalyzerFormValues) => void;
}) {
  const {
    register,
    handleSubmit,
    setValue,
    control,
    formState: { errors },
  } = useForm<AnalyzerFormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      repositoryUrl: 'https://github.com/TanStack/query',
      additionalConstraints: '',
      projectContext: {
        runtime: 'Node.js',
        runtimeVersion: '22',
        framework: 'React 19',
        packageManager: 'npm',
        deploymentTarget: 'vercel',
        commercialUse: true,
        allowedLicensePolicy: 'permissive_only',
        projectCriticality: 'commercial',
        teamSize: 'solo',
        adoptionGoal: 'Server state와 Cache를 관리한다.',
      },
    },
  });

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      <section className="space-y-3">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">
          <span className="text-primary">AdoptProof</span> AI
        </h1>
        <p className="max-w-2xl text-base text-muted">
          GitHub 공개 Repository의 Health와 프로젝트 Fit을 분리해, PoC 진행 여부를 근거
          중심으로 정리합니다.
        </p>
        <p className="max-w-2xl text-sm text-muted/80">
          공개 GitHub 정보와 입력한 프로젝트 조건을 기반으로 검토합니다. 보안 감사나
          License 법률 판단을 대신하지 않습니다.
        </p>
      </section>

      <section className="rounded-md border border-border bg-surface-variant/80 p-5 md:p-6">
        <label className={labelClass} htmlFor="repositoryUrl">
          GitHub Repository URL
        </label>
        <input
          id="repositoryUrl"
          className={fieldClass}
          placeholder="https://github.com/owner/repo"
          {...register('repositoryUrl')}
        />
        {errors.repositoryUrl && (
          <p className="mt-1 text-xs text-danger">{errors.repositoryUrl.message}</p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((url) => (
            <button
              key={url}
              type="button"
              className="rounded-sm border border-border bg-surface px-2 py-1 font-mono text-[11px] text-muted hover:border-primary/50 hover:text-primary-soft"
              onClick={() => setValue('repositoryUrl', url)}
            >
              {url.replace('https://github.com/', '')}
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-md border border-border bg-surface-variant/80 p-5 md:p-6">
        <h2 className="mb-4 text-lg font-semibold">프로젝트 조건</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Runtime" error={errors.projectContext?.runtime?.message}>
            <input className={fieldClass} {...register('projectContext.runtime')} />
          </Field>
          <Field label="Runtime Version">
            <input className={fieldClass} {...register('projectContext.runtimeVersion')} />
          </Field>
          <Field label="Framework">
            <input className={fieldClass} {...register('projectContext.framework')} />
          </Field>
          <Field label="Package Manager">
            <select className={fieldClass} {...register('projectContext.packageManager')}>
              <option value="npm">npm</option>
              <option value="pnpm">pnpm</option>
              <option value="yarn">yarn</option>
              <option value="bun">bun</option>
              <option value="other">other</option>
            </select>
          </Field>
          <Field label="Deployment Target">
            <select className={fieldClass} {...register('projectContext.deploymentTarget')}>
              <option value="vercel">vercel</option>
              <option value="netlify">netlify</option>
              <option value="aws">aws</option>
              <option value="docker">docker</option>
              <option value="local">local</option>
              <option value="other">other</option>
            </select>
          </Field>
          <Field label="License Policy">
            <select
              className={fieldClass}
              {...register('projectContext.allowedLicensePolicy')}
            >
              <option value="permissive_only">permissive_only</option>
              <option value="weak_copyleft_ok">weak_copyleft_ok</option>
              <option value="any_oss">any_oss</option>
              <option value="unknown">unknown</option>
            </select>
          </Field>
          <Field label="Criticality">
            <select
              className={fieldClass}
              {...register('projectContext.projectCriticality')}
            >
              <option value="prototype">prototype</option>
              <option value="internal">internal</option>
              <option value="commercial">commercial</option>
              <option value="regulated">regulated</option>
            </select>
          </Field>
          <Field label="Team Size">
            <select className={fieldClass} {...register('projectContext.teamSize')}>
              <option value="solo">solo</option>
              <option value="small">small</option>
              <option value="medium">medium</option>
              <option value="large">large</option>
            </select>
          </Field>
          <div className="md:col-span-2">
            <Field label="Adoption Goal">
              <textarea
                rows={2}
                className={fieldClass}
                {...register('projectContext.adoptionGoal')}
              />
            </Field>
          </div>
          <div className="md:col-span-2">
            <Controller
              name="projectContext.commercialUse"
              control={control}
              render={({ field }) => (
                <label className="flex items-center gap-2 text-sm text-on-surface">
                  <input
                    type="checkbox"
                    className="rounded border-border"
                    checked={field.value}
                    onChange={(e) => field.onChange(e.target.checked)}
                  />
                  Commercial use
                </label>
              )}
            />
          </div>
          <div className="md:col-span-2">
            <Field label="Additional Constraints (optional)">
              <textarea
                rows={2}
                className={fieldClass}
                {...register('additionalConstraints')}
              />
            </Field>
          </div>
        </div>
      </section>

      {errorTitle && errorMessage && (
        <ErrorPanel title={errorTitle} message={errorMessage} />
      )}

      <AnalysisProgress active={busy} />

      <Button type="submit" disabled={busy} className="w-full md:w-auto">
        {busy ? '분석 중…' : '도입 검토 시작'}
      </Button>
    </form>
  );
}

function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <span className={labelClass}>{label}</span>
      {children}
      {error && <p className="mt-1 text-xs text-danger">{error}</p>}
    </div>
  );
}
