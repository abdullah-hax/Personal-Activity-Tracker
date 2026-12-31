export type AppErrorCode =
  | 'BLANK_NAME'
  | 'DUPLICATE_CATEGORY_NAME'
  | 'DUPLICATE_TASK_NAME'
  | 'CATEGORY_HAS_TASKS'
  | 'CATEGORY_NOT_FOUND'
  | 'TASK_NOT_FOUND'
  | 'CROSS_SECTION'
  | 'INVALID_DATE'
  | 'DATE_BEFORE_CREATION'
  | 'FUTURE_DATE'
  | 'NOT_REGULAR_TASK'
  | 'NOT_ONE_TIME_TASK'
  | 'INVALID_BACKUP'
  | 'PERSISTENCE_ERROR';

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
    public readonly detail?: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export function errorMessage(err: unknown): string {
  if (err instanceof AppError) return err.message;
  return err instanceof Error ? err.message : 'Something went wrong.';
}
