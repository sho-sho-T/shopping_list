import type { Context } from "@contracts/shared-kernel/server";
import type { EnsureUserCommand } from "@contracts/user-public";
import type { UserError } from "@contracts/user-public";
import { linkUserSub, type UserRepository } from "@modules/user-write-model";
import { ResultAsync } from "neverthrow";

/**
 * ログインしたアカウントを、事前登録済みのユーザーに紐づける。
 * ユーザーの新規作成は行わない（登録は管理者が事前に行う）。未登録のメールアドレスは何もしない。
 */
export class EnsureUserHandler {
  constructor(private readonly repository: UserRepository) {}

  execute(command: EnsureUserCommand, _context: Context): ResultAsync<void, UserError> {
    return ResultAsync.fromSafePromise(
      (async () => {
        if (await this.repository.findBySub(command.sub)) return;
        const registered = await this.repository.findByEmail(command.email.trim().toLowerCase());
        if (!registered || registered.sub !== null) return;
        await this.repository.save(linkUserSub(registered, command.sub));
      })(),
    );
  }
}
