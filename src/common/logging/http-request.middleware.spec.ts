import { Logger } from '@nestjs/common';
import { EventEmitter } from 'node:events';
import type { Request, Response } from 'express';
import { HttpRequestMiddleware } from './http-request.middleware';
import { currentRequestId } from './request-context';

describe('HTTP request logging', () => {
  afterEach(() => jest.restoreAllMocks());

  it.each([
    [200, false, 'log'],
    [403, false, 'warn'],
    [500, false, 'error'],
    [200, true, 'warn'],
  ] as const)(
    'logs status %i and aborted %s at %s',
    (statusCode, aborted, level) => {
      const logger = jest
        .spyOn(Logger.prototype, level)
        .mockImplementation(() => {});
      const request = {
        method: 'PATCH',
        route: { path: '/api/v1/villages/:id' },
        originalUrl: '/api/v1/villages/private-id?token=secret',
        headers: { authorization: 'secret', 'x-request-id': 'untrusted' },
        body: { password: 'secret' },
      } as Request;
      const response = Object.assign(new EventEmitter(), {
        setHeader: jest.fn(),
        statusCode,
        writableFinished: !aborted,
      });
      let requestId: string | undefined;
      new HttpRequestMiddleware().use(
        request,
        response as unknown as Response,
        () => {
          requestId = currentRequestId();
        },
      );
      expect(requestId).toMatch(/^[0-9a-f-]{36}$/);
      expect(currentRequestId()).toBeUndefined();
      expect(response.setHeader).toHaveBeenCalledWith(
        'X-Request-Id',
        requestId,
      );
      if (!aborted) response.emit('finish');
      response.emit('close');
      expect(logger).toHaveBeenCalledTimes(1);
      expect(logger).toHaveBeenCalledWith({
        event: 'http.request',
        requestId,
        method: 'PATCH',
        route: '/api/v1/villages/:id',
        statusCode: aborted ? null : statusCode,
        durationMs: expect.any(Number),
        aborted,
      });
    },
  );
});
