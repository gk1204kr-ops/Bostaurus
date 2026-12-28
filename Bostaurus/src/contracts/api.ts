export type FieldErrors = Record<string, string[]>;
export type ApiSuccess<T, M = never> = { success: true; data: T; meta?: M };
export type ApiFailure = {
  success: false;
  error: { code: string; message: string; requestId: string; fields?: FieldErrors };
};
