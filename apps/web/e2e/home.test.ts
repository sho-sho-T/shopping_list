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
  await page.getByRole("button", { name: "追加", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toBeVisible();
}

test("has title and the home heading", async ({ page }) => {
  await open(page);
  await expect(page).toHaveTitle("kauka");
  await expect(page.getByRole("heading", { level: 1, name: "kauka" })).toBeVisible();
});

test("checking moves an item to bought, unchecking brings it back", async ({ page }) => {
  await open(page);
  const name = `牛乳-${Date.now()}`;
  await addItem(page, name);

  const row = page.getByRole("checkbox", { name: new RegExp(name) });
  await row.click();
  await expect(row).toHaveAttribute("aria-checked", "true");
  await expect(
    page
      .getByRole("region", { name: "買ったもの" })
      .getByRole("checkbox", { name: new RegExp(name) }),
  ).toBeVisible();

  await row.click();
  await expect(row).toHaveAttribute("aria-checked", "false");
  await expect(
    page
      .getByRole("region", { name: "買うもの" })
      .getByRole("checkbox", { name: new RegExp(name) }),
  ).toBeVisible();
});

test("adding the name of a bought item brings it back to the list", async ({ page }) => {
  await open(page);
  const name = `卵-${Date.now()}`;
  await addItem(page, name);
  await page.getByRole("checkbox", { name: new RegExp(name) }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveAttribute(
    "aria-checked",
    "true",
  );

  await page.getByLabel("商品名").fill(name);
  await page.getByRole("button", { name: "追加", exact: true }).click();

  await expect(page.getByText(/買うものに戻しました/)).toBeVisible();
  const rows = page.getByRole("checkbox", { name: new RegExp(name) });
  await expect(rows).toHaveCount(1);
  await expect(rows).toHaveAttribute("aria-checked", "false");
});

test("does not add the same item twice", async ({ page }) => {
  await open(page);
  const name = `食パン-${Date.now()}`;
  await addItem(page, name);

  await page.getByLabel("商品名").fill(name);
  await page.getByRole("button", { name: "追加", exact: true }).click();

  await expect(page.getByText(/すでに買うものにあります/)).toBeVisible();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveCount(1);
});

test("removes a bought item from the menu and can undo it", async ({ page }) => {
  await open(page);
  const name = `バナナ-${Date.now()}`;
  await addItem(page, name);
  await page.getByRole("checkbox", { name: new RegExp(name) }).click();

  await page.getByRole("button", { name: `${name}のメニュー` }).click();
  await page.getByRole("button", { name: "リストから削除" }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveCount(0);

  await page.getByRole("button", { name: "元に戻す" }).click();
  await expect(page.getByRole("checkbox", { name: new RegExp(name) })).toHaveAttribute(
    "aria-checked",
    "true",
  );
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

test("opens the settings screen from the home screen", async ({ page }) => {
  await open(page);
  await page.getByRole("link", { name: "設定" }).click();
  await expect(page.getByText("ローカルの家")).toBeVisible();
  await page.getByRole("link", { name: "戻る" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "kauka" })).toBeVisible();
});

test("redirects a user who is not registered in any room", async ({ browser }) => {
  const stranger = await openAs(browser, "stranger@example.com");
  await expect(stranger).toHaveURL(/\/not-registered$/);
});
