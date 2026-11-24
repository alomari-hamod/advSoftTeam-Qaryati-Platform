import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Request, Response } from 'express';

@Catch()
export class HttpErrorFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpErrorFilter.name);
  catch(error: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const req = ctx.getRequest<Request>();
    const res = ctx.getResponse<Response>();
    let status = HttpStatus.INTERNAL_SERVER_ERROR;
    let code = 'INTERNAL_ERROR';
    let message = 'Unexpected server error';
    let details: unknown;

    if (error instanceof HttpException) {
      status = error.getStatus();
      code = HttpStatus[status] || `HTTP_${status}`;
      const body = error.getResponse();
      if (typeof body === 'string') message = body;
      else if (body && typeof body === 'object') {
        const response = body as { message?: string | string[]; details?: unknown };
        message = Array.isArray(response.message) ? 'Request validation failed' : response.message ?? error.message;
        details = Array.isArray(response.message) ? response.message : response.details;
      }
    } else if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === 'P2002') { status = 409; code = 'UNIQUE_CONSTRAINT'; message = 'A record with this unique key already exists'; }
      else if (error.code === 'P2003') { status = 409; code = 'FOREIGN_KEY_CONSTRAINT'; message = 'Related record is still in use'; }
      else if (error.code === 'P2025') { status = 404; code = 'NOT_FOUND'; message = 'Resource does not exist'; }
    }
    if (status >= 500) this.logger.error(error instanceof Error ? error.stack : String(error));
    res.status(status).json({
      error: {
        code,
        message,
        ...(details ? { details } : {}),
        requestId: res.getHeader('x-request-id') ?? null,
        path: req.path,
        timestamp: new Date().toISOString(),
      },
    });
  }
}
