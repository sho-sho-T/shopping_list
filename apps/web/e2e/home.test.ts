import { expect, test } from "@playwright/test";
import type { Browser, Page } from "@playwright/test";

// ローカル開発モード（認証バイパス）では、Cookie でユーザーを切り替えられる。
// seed.sql で同じルームに2人（local@example.com / partner@example.com）が登録されている。
const BASE_URL = "http://localhost:3001";

// すべてのテストが同じルームを共有する（「チェック済みをクリア」などが他のテストに影響する）ため、直列で実行する
test.describe.configure({ mode: "serial" });

async function openAs(browser: Browser, email: string): Promise<Page> {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
  await context.addCookies([{ name: "kauka-dev-email", value: email, url: BASE_URL }]);
  const page = await context.newPage();
  await open(page);
  return page;
}

/** hydration 前に入力すると React の状態で上書きされるため、読み込み完了を待つ */
async function open(page: Page, path = "/") {
  await page.goto(path);
  await page.waitForLoadState("networkidle");
}

async function addItem(page: Page, name: string) {
  await page.getByLabel("商品名").fill(name);
  await page.getByRole("button", { name: "追加" }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toBeVisible();
}

test("has title and the home heading", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("kauka");
  await expect(page.getByRole("heading", { level: 1, name: "kauka" })).toBeVisible();
});

test("adds, checks, unchecks and clears items", async ({ page }) => {
  await open(page);
  const name = `牛乳-${Date.now()}`;
  await addItem(page, name);

  const row = page.getByRole("checkbox", { name: new RegExp(name) });
  await row.click();
  await expect(page.getByText(/カートに入れたもの（\d+）/)).toBeVisible();
  await expect(row).toHaveAttribute("aria-checked", "true");

  await row.click();
  await expect(row).toHaveAttribute("aria-checked", "false");

  await row.click();
  await page.getByRole("button", { name: "チェック済みをクリア" }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveCount(0);
});

test("does not add the same item twice", async ({ page }) => {
  await open(page);
  const name = `卵-${Date.now()}`;
  await addItem(page, name);

  await page.getByLabel("商品名").fill(name);
  await page.getByRole("button", { name: "追加" }).click();

  await expect(page.getByText(/すでにリストにあります/)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveCount(1);
});

test("shares the list between two members in real time", async ({ browser }) => {
  const me = await openAs(browser, "local@example.com");
  const partner = await openAs(browser, "partner@example.com");
  const name = `食パン-${Date.now()}`;

  await addItem(me, name);
  const partnerRow = partner.getByRole("checkbox", { name: new RegExp(name) });
  await expect(partnerRow).toBeVisible();

  await partnerRow.click();
  await expect(me.getByRole("checkbox", { name: new RegExp(name) })).toHaveAttribute(
    "aria-checked",
    "true",
  );
});

test("opens the sub screens from the home screen", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "商品管理" }).click();
  await expect(page.getByRole("heading", { name: "商品管理" })).toBeVisible();
  await page.getByRole("link", { name: "戻る" }).click();

  await page.getByRole("link", { name: /購入予測/ }).click();
  await expect(page.getByRole("heading", { name: "購入予測" })).toBeVisible();
  await page.getByRole("link", { name: "戻る" }).click();

  await page.getByRole("link", { name: "設定" }).click();
  await expect(page.getByText("ローカルの家")).toBeVisible();
});

test("redirects a user who is not registered in any room", async ({ browser }) => {
  const stranger = await openAs(browser, "stranger@example.com");
  await expect(stranger).toHaveURL(/\/not-registered$/);
});
