export type AppToolErrorCode = 'not_found' | 'forbidden' | 'invalid_argument' | 'conflict';

/** Erro de domínio que pode ser mostrado à IA/usuário (sem detalhes internos). */
export class AppToolError extends Error {
  constructor(
    readonly code: AppToolErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'AppToolError';
  }
}

export const notFound = (message: string) => new AppToolError('not_found', message);
export const forbidden = (message = 'Você não é membro desta mudança.') =>
  new AppToolError('forbidden', message);
export const conflict = (message: string) => new AppToolError('conflict', message);
export const invalid = (message: string) => new AppToolError('invalid_argument', message);
