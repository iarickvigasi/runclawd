import { describe, it, expect } from 'vitest';

import {
  AppError,
  NotFoundError,
  UnauthorizedError,
  ForbiddenError,
  BadRequestError,
  ConflictError,
  ServiceUnavailableError,
} from '../../src/lib/errors.js';

describe('AppError', () => {
  it('creates error with custom message, statusCode, and code', () => {
    const error = new AppError('Something broke', 500, 'INTERNAL_ERROR');
    expect(error.message).toBe('Something broke');
    expect(error.statusCode).toBe(500);
    expect(error.code).toBe('INTERNAL_ERROR');
    expect(error.name).toBe('AppError');
  });

  it('uses default statusCode and code', () => {
    const error = new AppError('test');
    expect(error.statusCode).toBe(500);
    expect(error.code).toBe('INTERNAL_ERROR');
  });

  it('is an instance of Error', () => {
    const error = new AppError('test');
    expect(error).toBeInstanceOf(Error);
    expect(error).toBeInstanceOf(AppError);
  });
});

describe('NotFoundError', () => {
  it('sets message from resource name', () => {
    const error = new NotFoundError('Instance');
    expect(error.message).toBe('Instance not found');
    expect(error.statusCode).toBe(404);
    expect(error.code).toBe('NOT_FOUND');
    expect(error.name).toBe('NotFoundError');
  });

  it('is an instance of AppError', () => {
    const error = new NotFoundError('User');
    expect(error).toBeInstanceOf(AppError);
    expect(error).toBeInstanceOf(Error);
  });
});

describe('UnauthorizedError', () => {
  it('uses default message', () => {
    const error = new UnauthorizedError();
    expect(error.message).toBe('Unauthorized');
    expect(error.statusCode).toBe(401);
    expect(error.code).toBe('UNAUTHORIZED');
    expect(error.name).toBe('UnauthorizedError');
  });

  it('accepts custom message', () => {
    const error = new UnauthorizedError('Token expired');
    expect(error.message).toBe('Token expired');
  });

  it('is an instance of AppError', () => {
    expect(new UnauthorizedError()).toBeInstanceOf(AppError);
  });
});

describe('ForbiddenError', () => {
  it('uses default message', () => {
    const error = new ForbiddenError();
    expect(error.message).toBe('Forbidden');
    expect(error.statusCode).toBe(403);
    expect(error.code).toBe('FORBIDDEN');
    expect(error.name).toBe('ForbiddenError');
  });

  it('accepts custom message', () => {
    const error = new ForbiddenError('Insufficient permissions');
    expect(error.message).toBe('Insufficient permissions');
  });

  it('is an instance of AppError', () => {
    expect(new ForbiddenError()).toBeInstanceOf(AppError);
  });
});

describe('BadRequestError', () => {
  it('sets message and defaults', () => {
    const error = new BadRequestError('Invalid input');
    expect(error.message).toBe('Invalid input');
    expect(error.statusCode).toBe(400);
    expect(error.code).toBe('BAD_REQUEST');
    expect(error.name).toBe('BadRequestError');
  });

  it('is an instance of AppError', () => {
    expect(new BadRequestError('test')).toBeInstanceOf(AppError);
  });
});

describe('ConflictError', () => {
  it('sets message and defaults', () => {
    const error = new ConflictError('Already exists');
    expect(error.message).toBe('Already exists');
    expect(error.statusCode).toBe(409);
    expect(error.code).toBe('CONFLICT');
    expect(error.name).toBe('ConflictError');
  });

  it('is an instance of AppError', () => {
    expect(new ConflictError('test')).toBeInstanceOf(AppError);
  });
});

describe('ServiceUnavailableError', () => {
  it('uses default message', () => {
    const error = new ServiceUnavailableError();
    expect(error.message).toBe('Service temporarily unavailable');
    expect(error.statusCode).toBe(503);
    expect(error.code).toBe('SERVICE_UNAVAILABLE');
    expect(error.name).toBe('ServiceUnavailableError');
  });

  it('accepts custom message', () => {
    const error = new ServiceUnavailableError('Hetzner API down');
    expect(error.message).toBe('Hetzner API down');
  });

  it('is an instance of AppError', () => {
    expect(new ServiceUnavailableError()).toBeInstanceOf(AppError);
  });
});
