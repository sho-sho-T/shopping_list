import {
  ApplicationError,
  DomainError,
  OptimisticLockError,
} from "@contracts/shared-kernel/public";

export class ItemNotFoundError extends DomainError {
  readonly tag = "ItemNotFound" as const;
  constructor(readonly itemId: string) {
    super(`Item not found: ${itemId}`);
  }
}

export class ProductNotFoundError extends DomainError {
  readonly tag = "ProductNotFound" as const;
  constructor(readonly productId: string) {
    super(`Product not found: ${productId}`);
  }
}

export class InvalidItemStateError extends DomainError {
  readonly tag = "InvalidItemState" as const;
  constructor(
    readonly itemId: string,
    reason: string,
  ) {
    super(`Invalid item state (${itemId}): ${reason}`);
  }
}

export class DuplicateNameError extends DomainError {
  readonly tag = "DuplicateName" as const;
  constructor(readonly name: string) {
    super(`Name already exists: ${name}`);
  }
}

export class ShoppingUnauthorizedError extends ApplicationError {
  readonly tag = "ShoppingUnauthorized" as const;
  constructor() {
    super("Authenticated context is required");
  }
}

export class UnknownShoppingCommandError extends ApplicationError {
  readonly tag = "UnknownShoppingCommand" as const;
  constructor(readonly commandType: string) {
    super(`Unknown command: ${commandType}`);
  }
}

export class UnknownShoppingQueryError extends ApplicationError {
  readonly tag = "UnknownShoppingQuery" as const;
  constructor(readonly queryType: string) {
    super(`Unknown query: ${queryType}`);
  }
}

export type ShoppingError =
  | ItemNotFoundError
  | ProductNotFoundError
  | InvalidItemStateError
  | DuplicateNameError
  | OptimisticLockError
  | ShoppingUnauthorizedError
  | UnknownShoppingCommandError
  | UnknownShoppingQueryError;
