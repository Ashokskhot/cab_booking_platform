
import { randomUUID } from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { RequestContextService } from './request-context.service.js';

export function RequestIdMiddleware(
  req: Request,
  res: Response,
  next: NextFunction,
): void {
  const requestId = randomUUID();
  const correlationId =
    req.get('x-correlation-id')?.trim() || requestId;

  res.setHeader('X-Request-ID', requestId);
  res.setHeader('X-Correlation-ID', correlationId);

  RequestContextService.run(
    {
      requestId,
      correlationId,
    },
    next,
  );
}
