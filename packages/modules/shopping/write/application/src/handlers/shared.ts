import { OptimisticLockError } from "@contracts/shared-kernel/public";
import type { Context, ProtectedContext } from "@contracts/shared-kernel/server";
import { ShoppingUnauthorizedError, type ShoppingError } from "@contracts/shopping-public";
import { err, errAsync, ok, ResultAsync, type Result } from "neverthrow";

export type Clock = () => Date;

export const systemClock: Clock = () => new Date();

export type HandlerResult = Result<void, ShoppingError>;

export const success: HandlerResult = ok(undefined);

export function failure(error: ShoppingError): HandlerResult {
  return err(error);
}

/**
 * protected context を必須とし、楽観ロック競合は Result の失敗として扱う。
 * それ以外の予期しない例外はそのまま reject する。
 */
export function handle(
  context: Context,
  fn: (context: ProtectedContext) => Promise<HandlerResult>,
): ResultAsync<void, ShoppingError> {
  if (context.kind !== "protected") {
    return errAsync(new ShoppingUnauthorizedError());
  }
  return new ResultAsync(
    fn(context).catch((e: unknown) =>
      e instanceof OptimisticLockError ? failure(e) : Promise.reject(e),
    ),
  );
}
