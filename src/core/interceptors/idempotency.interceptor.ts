import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  ConflictException,
  InternalServerErrorException,
} from '@nestjs/common';
import { Observable, throwError } from 'rxjs';
import { tap, catchError } from 'rxjs/operators';
import { Request } from 'express';
import Redis from 'ioredis';

@Injectable()
export class IdempotencyInterceptor implements NestInterceptor {
  private redis: Redis;

  constructor() {
    const redisUrl = process.env.REDIS_URL;
    if (!redisUrl) {
      throw new Error('REDIS_URL environment variable is not defined');
    }
    this.redis = new Redis(redisUrl);
  }

  async intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Promise<Observable<unknown>> {
    const request = context.switchToHttp().getRequest<Request>();
    const key = request.headers['x-idempotency-key'];

    // If no idempotency key is provided, proceed without idempotency check
    if (!key || typeof key !== 'string') {
      return next.handle();
    }

    try {
      // Try to set the key with NX (only if not exists)
      // Returns 'OK' if set successfully, null if key already exists
      const result = await this.redis.set(key, 'processing', 'EX', 86400, 'NX');

      if (!result) {
        throw new ConflictException(
          'Request already in progress or processed.',
        );
      }

      // Handle the request and clean up the key after completion
      return next.handle().pipe(
        tap(() => {
          // Mark as completed instead of deleting to prevent replay attacks
          this.redis
            .set(key, 'completed', 'EX', 86400)
            .catch((error: Error) => {
              console.error('Failed to update idempotency key:', error.message);
            });
        }),
        catchError((error: Error) => {
          // Clean up the key on error to allow retry
          this.redis.del(key).catch((delError: Error) => {
            console.error(
              'Failed to delete idempotency key:',
              delError.message,
            );
          });
          return throwError(() => error);
        }),
      );
    } catch (error) {
      if (error instanceof ConflictException) {
        throw error;
      }
      throw new InternalServerErrorException(
        'Failed to process idempotency check',
      );
    }
  }
}
