/** Application error hierarchy. HTTP mapping happens only in the error middleware. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = new.target.name;
  }
}
export class ValidationError extends AppError {
  constructor(message = 'Invalid request', details?: unknown) { super(400, 'VALIDATION_ERROR', message, details); }
}
export class UnauthorizedError extends AppError {
  constructor(message = 'Please sign in to continue') { super(401, 'UNAUTHORIZED', message); }
}
export class ForbiddenError extends AppError {
  constructor(message = 'You do not have permission to do that') { super(403, 'FORBIDDEN', message); }
}
export class NotFoundError extends AppError {
  constructor(entity = 'Resource') { super(404, 'NOT_FOUND', `${entity} not found`); }
}
export class ConflictError extends AppError {
  constructor(message: string, details?: unknown) { super(409, 'CONFLICT', message, details); }
}
export class BusinessRuleError extends AppError {
  constructor(message: string, code = 'BUSINESS_RULE', details?: unknown) { super(422, code, message, details); }
}
export class PaymentError extends AppError {
  constructor(message: string, details?: unknown) { super(402, 'PAYMENT_FAILED', message, details); }
}

export const assertFound = <T>(value: T | null | undefined, entity: string): T => {
  if (value === null || value === undefined) throw new NotFoundError(entity);
  return value;
};
