import { ApplicationError, DomainError } from "@contracts/shared-kernel/public";

export class InvalidPushEndpointError extends DomainError {
  readonly tag = "InvalidPushEndpoint" as const;
  constructor(readonly endpoint: string) {
    super(`Push endpoint is not allowed: ${endpoint}`);
  }
}

export class NotificationUnauthorizedError extends ApplicationError {
  readonly tag = "NotificationUnauthorized" as const;
  constructor() {
    super("Authenticated context is required");
  }
}

export class UnknownNotificationCommandError extends ApplicationError {
  readonly tag = "UnknownNotificationCommand" as const;
  constructor(readonly commandType: string) {
    super(`Unknown command: ${commandType}`);
  }
}

export class UnknownNotificationQueryError extends ApplicationError {
  readonly tag = "UnknownNotificationQuery" as const;
  constructor(readonly queryType: string) {
    super(`Unknown query: ${queryType}`);
  }
}

export type NotificationError =
  | InvalidPushEndpointError
  | NotificationUnauthorizedError
  | UnknownNotificationCommandError
  | UnknownNotificationQueryError;
