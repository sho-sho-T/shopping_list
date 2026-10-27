import { describe, expect, it } from "vitest";

import { createPushSubscription, isAllowedPushEndpoint } from "./push-subscription";

describe("isAllowedPushEndpoint", () => {
  it.each([
    "https://fcm.googleapis.com/fcm/send/abc",
    "https://updates.push.services.mozilla.com/wpush/v2/abc",
    "https://web.push.apple.com/QGx8",
    "https://wns2-par02p.notify.windows.com/w/?token=abc",
  ])("allows the push service %s", (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(true);
  });

  it.each([
    "http://fcm.googleapis.com/fcm/send/abc",
    "https://fcm.googleapis.com:8443/fcm/send/abc",
    "https://user:pass@fcm.googleapis.com/fcm/send/abc",
    "https://example.com/push",
    "https://fcm.googleapis.com.evil.example/push",
    "https://evilpush.apple.com/push",
    "not a url",
  ])("rejects %s", (endpoint) => {
    expect(isAllowedPushEndpoint(endpoint)).toBe(false);
  });
});

describe("createPushSubscription", () => {
  const base = { id: "s1", roomId: "r1", userId: "u1", p256dh: "key", auth: "auth" };

  it("creates a subscription for an allowed endpoint", () => {
    expect(
      createPushSubscription({ ...base, endpoint: "https://fcm.googleapis.com/fcm/send/abc" }),
    ).toEqual({ ...base, endpoint: "https://fcm.googleapis.com/fcm/send/abc" });
  });

  it("refuses an endpoint outside the push services", () => {
    expect(createPushSubscription({ ...base, endpoint: "https://example.com/push" })).toBe(
      undefined,
    );
  });
});
