export class AppError extends Error {
  status: number;
  code:
    | 'INVALID_INPUT'
    | 'REPOSITORY_NOT_FOUND'
    | 'REPOSITORY_FORBIDDEN'
    | 'GITHUB_RATE_LIMITED'
    | 'APP_RATE_LIMITED'
    | 'UPSTREAM_ERROR'
    | 'ANALYSIS_FAILED';
  retryAfterSeconds?: number;

  constructor(
    status: number,
    code: AppError['code'],
    message: string,
    retryAfterSeconds?: number,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
