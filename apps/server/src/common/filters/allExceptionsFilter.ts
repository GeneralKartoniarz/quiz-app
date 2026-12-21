import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { Request, Response } from 'express';
import { appendFile, mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name); 
  private readonly alertLogPath = join(process.cwd(), 'logs', 'alerts.log'); 

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>(); 
    const request = ctx.getRequest<Request>();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR; 
    let message: string | string[] = 'Wewnetrzny blad serwera'; 

    if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const exceptionResponse = exception.getResponse();

      if (typeof exceptionResponse === 'string') {
        message = exceptionResponse;
      } else if (
        typeof exceptionResponse === 'object' &&
        exceptionResponse !== null &&
        'message' in exceptionResponse
      ) {
        const rawMessage = (exceptionResponse as { message: unknown }).message;
        if (typeof rawMessage === 'string' || Array.isArray(rawMessage)) {
          message = rawMessage;
        }
      }
    } else if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        statusCode = HttpStatus.CONFLICT;
        message = 'Rekord o podanych danych juz istnieje';
      } else if (exception.code === 'P2025') {
        statusCode = HttpStatus.NOT_FOUND;
        message = 'Nie znaleziono wymaganego rekordu w bazie danych';
      } else {
        statusCode = HttpStatus.BAD_REQUEST;
        message = `Blad bazy danych (${exception.code})`;
      }
    } else if (exception instanceof Error) {
      message = exception.message;
    }

    const flatMessage = Array.isArray(message) ? message.join(', ') : message;
    const logMessage = `${request.method} ${request.url} -> ${statusCode} | ${flatMessage}`;

    if (statusCode >= 500) {
      const stack = exception instanceof Error ? exception.stack : undefined;
      this.logger.error(logMessage, stack);
      void this.writeAlertToFile(
        request.method,
        request.url,
        statusCode,
        flatMessage,
        stack,
      );
    } else {
      this.logger.warn(logMessage);
    }

    response.status(statusCode).json({
      statusCode,
      timestamp: new Date().toISOString(),
      path: request.url,
      method: request.method,
      message,
    });
  }

  private async writeAlertToFile(
    method: string,
    url: string,
    statusCode: number,
    message: string,
    stack?: string,
  ): Promise<void> {
    const alertEntry = {
      timestamp: new Date().toISOString(),
      level: 'ALERT',
      statusCode,
      method,
      url,
      message,
      stack: stack ?? null,
    }; 

    try {
      await mkdir(dirname(this.alertLogPath), { recursive: true });
      await appendFile(
        this.alertLogPath,
        `${JSON.stringify(alertEntry)}\n`,
        'utf-8',
      );
    } catch (err: unknown) {
      this.logger.warn(
        `Nie udalo sie zapisac alertu do pliku: ${
          err instanceof Error ? err.message : 'nieznany blad'
        }`,
      );
    }
  }
}
