import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import { QueryFailedError } from 'typeorm';

/** Turns PostgreSQL constraint errors into clear 409 / 400 answers instead of 500. */
@Catch(QueryFailedError)
export class DbErrorFilter implements ExceptionFilter {
  catch(err: QueryFailedError & { code?: string; detail?: string }, host: ArgumentsHost) {
    const res = host.switchToHttp().getResponse<Response>();
    const map: Record<string, [number, string]> = {
      '23505': [HttpStatus.CONFLICT, 'Already exists'],
      '23503': [HttpStatus.CONFLICT, 'Linked record exists or is missing'],
      '23502': [HttpStatus.BAD_REQUEST, 'Required field is missing'],
      '22P02': [HttpStatus.BAD_REQUEST, 'Invalid value'],
    };
    const [statusCode, error] = map[err.code ?? ''] ?? [HttpStatus.INTERNAL_SERVER_ERROR, 'Database error'];
    res.status(statusCode).json({
      statusCode,
      error,
      message: statusCode === 500 ? 'Database error' : (err.detail ?? err.message),
    });
  }
}
