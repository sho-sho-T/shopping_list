import { ApplicationError, DomainError } from "@contracts/shared-kernel/public";

export class RoomNotFoundError extends DomainError {
  readonly tag = "RoomNotFound" as const;
  constructor(readonly roomId: string) {
    super(`Room not found: ${roomId}`);
  }
}

export class RoomUnauthorizedError extends ApplicationError {
  readonly tag = "RoomUnauthorized" as const;
  constructor() {
    super("Authenticated context is required");
  }
}

export class UnknownRoomQueryError extends ApplicationError {
  readonly tag = "UnknownRoomQuery" as const;
  constructor(readonly queryType: string) {
    super(`Unknown query: ${queryType}`);
  }
}

export type RoomError = RoomNotFoundError | RoomUnauthorizedError | UnknownRoomQueryError;
