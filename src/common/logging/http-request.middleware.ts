import { Injectable, Logger, NestMiddleware } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { performance } from 'node:perf_hooks';
import type { NextFunction, Request, Response } from 'express';
import { requestContext } from './request-context';

@Injectable()
export class HttpRequestMiddleware implements NestMiddleware {
  private readonly logger = new Logger(HttpRequestMiddleware.name);

  use(request: Request, response: Response, next: NextFunction): void {
    const requestId = randomUUID();
    const startedAt = performance.now();
    response.setHeader('X-Request-Id', requestId);

    const log = (aborted: boolean) => {
      const route: unknown = request.route?.path;
      const entry = {
        event: 'http.request',
        requestId,
        method: request.method,
        route:
          typeof route === 'string' && route.startsWith('/')
            ? route
            : '(unmatched)',
        statusCode: aborted ? null : response.statusCode,
        durationMs: Number((performance.now() - startedAt).toFixed(2)),
        aborted,
      };
      if (!aborted && response.statusCode >= 500) this.logger.error(entry);
      else if (aborted || response.statusCode >= 400) this.logger.warn(entry);
      else this.logger.log(entry);
    };
    response.once('finish', () => log(false));
    response.once('close', () => {
      if (!response.writableFinished) log(true);
    });
    requestContext.run(requestId, next);
  }
}
