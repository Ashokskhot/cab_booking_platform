
import { Injectable } from '@nestjs/common';
import { AsyncLocalStorage } from 'node:async_hooks';

export interface RequestContext {
  requestId: string;
  correlationId: string;
}

@Injectable()
export class RequestContextService {
  private static readonly storage =
    new AsyncLocalStorage<RequestContext>();

  static getRequest(): RequestContext | undefined {
    return RequestContextService.storage.getStore();
  }

  static run<T>(context: RequestContext, callback: () => T): T {
    return RequestContextService.storage.run(context, callback);
  }
}
