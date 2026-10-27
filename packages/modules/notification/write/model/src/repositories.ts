import type { PushSubscription } from "./push-subscription";

export interface PushSubscriptionRepository {
  /**
   * endpoint をキーに保存する。同じ端末で別のユーザーが購読し直した場合は、そのユーザーの購読に付け替える
   * （1台の端末に届く通知は、最後に購読したユーザー宛てのものだけにする）
   */
  save(subscription: PushSubscription): Promise<void>;
  /** 自分の購読だけを削除できる。削除できたら true */
  delete(userId: string, endpoint: string): Promise<boolean>;
}
