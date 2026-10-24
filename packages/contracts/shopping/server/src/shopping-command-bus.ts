import type { CommandBus, Context } from "@contracts/shared-kernel/server";
import type { ShoppingCommand, ShoppingError } from "@contracts/shopping-public";
import type { ResultAsync } from "neverthrow";

export interface ShoppingCommandBus extends CommandBus<ShoppingCommand, ShoppingError> {
  execute(command: ShoppingCommand, context: Context): ResultAsync<void, ShoppingError>;
}
