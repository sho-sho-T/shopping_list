import { OptimisticLockError } from "@contracts/shared-kernel/public";
import type {
  Category,
  CycleMode,
  ItemStatus,
  ListItemDto,
  ProductDto,
  PurchaseDto,
} from "@contracts/shopping-public";
import type { PredictionSource, ShoppingReadModelStore } from "@modules/shopping-read-model";
import type {
  ListItem,
  ListItemRepository,
  Product,
  ProductRepository,
  PurchaseRecord,
} from "@modules/shopping-write-model";
import {
  listItemsTable,
  productsTable,
  purchaseRecordsTable,
  usersTable,
  type AppDatabase,
  type ListItemRow,
  type ProductRow,
} from "@platform/db-d1";
import { and, asc, desc, eq, exists, inArray, isNotNull, isNull, sql } from "drizzle-orm";

function toProduct(row: ProductRow): Product {
  return {
    id: row.id,
    roomId: row.roomId,
    name: row.name,
    nameKey: row.nameKey,
    category: row.category as Category,
    cycleMode: row.cycleMode as CycleMode,
    manualCycleDays: row.manualCycleDays,
    hidden: row.hidden,
    snoozedUntil: row.snoozedUntil,
    version: row.version,
  };
}

function toListItem(row: ListItemRow): ListItem {
  return {
    id: row.id,
    roomId: row.roomId,
    productId: row.productId,
    name: row.name,
    nameKey: row.nameKey,
    quantity: row.quantity,
    category: row.category as Category,
    status: row.status as ItemStatus,
    checkedAt: row.checkedAt,
    checkedBy: row.checkedBy,
    createdBy: row.createdBy,
    version: row.version,
  };
}

export class D1ProductRepository implements ProductRepository {
  constructor(private readonly db: AppDatabase) {}

  async findById(roomId: string, id: string): Promise<Product | undefined> {
    const [row] = await this.db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.roomId, roomId), eq(productsTable.id, id)))
      .limit(1);
    return row ? toProduct(row) : undefined;
  }

  async findByNameKey(roomId: string, nameKey: string): Promise<Product | undefined> {
    const [row] = await this.db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.roomId, roomId), eq(productsTable.nameKey, nameKey)))
      .limit(1);
    return row ? toProduct(row) : undefined;
  }

  async save(product: Product): Promise<void> {
    const timestamp = new Date().toISOString();
    const values = {
      name: product.name,
      nameKey: product.nameKey,
      category: product.category,
      cycleMode: product.cycleMode,
      manualCycleDays: product.manualCycleDays,
      hidden: product.hidden,
      snoozedUntil: product.snoozedUntil,
      version: product.version,
      updatedAt: timestamp,
    };

    if (product.version === 1) {
      await this.db
        .insert(productsTable)
        .values({ id: product.id, roomId: product.roomId, createdAt: timestamp, ...values });
      return;
    }

    const result = await this.db
      .update(productsTable)
      .set(values)
      .where(
        and(
          eq(productsTable.id, product.id),
          eq(productsTable.roomId, product.roomId),
          eq(productsTable.version, product.version - 1),
        ),
      )
      .run();
    if (result.meta.changes === 0) {
      throw new OptimisticLockError("Product", product.id, product.version);
    }
  }
}

export class D1ListItemRepository implements ListItemRepository {
  constructor(private readonly db: AppDatabase) {}

  async findById(roomId: string, id: string): Promise<ListItem | undefined> {
    const [row] = await this.db
      .select()
      .from(listItemsTable)
      .where(and(eq(listItemsTable.roomId, roomId), eq(listItemsTable.id, id)))
      .limit(1);
    return row ? toListItem(row) : undefined;
  }

  async findByNameKey(roomId: string, nameKey: string): Promise<ListItem | undefined> {
    const [row] = await this.db
      .select()
      .from(listItemsTable)
      .where(and(eq(listItemsTable.roomId, roomId), eq(listItemsTable.nameKey, nameKey)))
      .limit(1);
    return row ? toListItem(row) : undefined;
  }

  async insert(item: ListItem): Promise<boolean> {
    const timestamp = new Date().toISOString();
    const result = await this.db
      .insert(listItemsTable)
      .values({
        id: item.id,
        roomId: item.roomId,
        productId: item.productId,
        name: item.name,
        nameKey: item.nameKey,
        quantity: item.quantity,
        category: item.category,
        status: item.status,
        checkedAt: item.checkedAt,
        checkedBy: item.checkedBy,
        createdBy: item.createdBy,
        version: item.version,
        createdAt: timestamp,
        updatedAt: timestamp,
      })
      .onConflictDoNothing()
      .run();
    return result.meta.changes > 0;
  }

  async update(item: ListItem): Promise<void> {
    const result = await this.db
      .update(listItemsTable)
      .set({
        productId: item.productId,
        name: item.name,
        nameKey: item.nameKey,
        quantity: item.quantity,
        category: item.category,
        version: item.version,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(listItemsTable.id, item.id),
          eq(listItemsTable.roomId, item.roomId),
          eq(listItemsTable.version, item.version - 1),
        ),
      )
      .run();
    if (result.meta.changes === 0) {
      throw new OptimisticLockError("ListItem", item.id, item.version);
    }
  }

  async deleteUnchecked(roomId: string, id: string): Promise<boolean> {
    const result = await this.db
      .delete(listItemsTable)
      .where(
        and(
          eq(listItemsTable.roomId, roomId),
          eq(listItemsTable.id, id),
          eq(listItemsTable.status, "unchecked"),
        ),
      )
      .run();
    return result.meta.changes > 0;
  }

  async deleteChecked(roomId: string): Promise<number> {
    const result = await this.db
      .delete(listItemsTable)
      .where(and(eq(listItemsTable.roomId, roomId), eq(listItemsTable.status, "checked")))
      .run();
    return result.meta.changes;
  }

  /**
   * D1 の batch は1トランザクションで実行される。
   * 1 の条件付き UPDATE が成功するのは同時チェックのうち1人だけで、2・3 は
   * 「自分がいまチェックした行」にしか作用しないため、購入履歴は1件になる。
   * さらに purchase_records の部分 UNIQUE 制約が二重作成を防ぐ。
   */
  async saveCheck(checked: ListItem, record: PurchaseRecord): Promise<void> {
    const { id, roomId, checkedAt, checkedBy } = checked;
    const timestamp = new Date().toISOString();
    if (!checkedAt || !checkedBy) throw new Error("saveCheck requires a checked item");

    // 「自分がいまチェックした行」だけを対象にする条件
    const justChecked = and(
      eq(listItemsTable.id, id),
      eq(listItemsTable.roomId, roomId),
      eq(listItemsTable.checkedAt, checkedAt),
      eq(listItemsTable.checkedBy, checkedBy),
    );

    await this.db.batch([
      this.db
        .update(listItemsTable)
        .set({
          status: "checked",
          checkedAt,
          checkedBy,
          version: sql`${listItemsTable.version} + 1`,
          updatedAt: timestamp,
        })
        .where(
          and(
            eq(listItemsTable.id, id),
            eq(listItemsTable.roomId, roomId),
            eq(listItemsTable.status, "unchecked"),
          ),
        ),
      this.db
        .insert(purchaseRecordsTable)
        .select(
          this.db
            .select({
              id: sql<string>`${record.id}`.as("id"),
              roomId: listItemsTable.roomId,
              listItemId: sql<string>`${listItemsTable.id}`.as("list_item_id"),
              productId: listItemsTable.productId,
              productName: sql<string>`${listItemsTable.name}`.as("product_name"),
              quantity: listItemsTable.quantity,
              purchasedAt: sql<string>`${listItemsTable.checkedAt}`.as("purchased_at"),
              purchasedBy: sql<string>`${listItemsTable.checkedBy}`.as("purchased_by"),
              cancelledAt: sql<string | null>`NULL`.as("cancelled_at"),
            })
            .from(listItemsTable)
            .where(justChecked),
        )
        .onConflictDoNothing(),
      // 購入したら「まだ必要ない」の延期は解除する
      this.db
        .update(productsTable)
        .set({
          snoozedUntil: null,
          version: sql`${productsTable.version} + 1`,
          updatedAt: timestamp,
        })
        .where(
          and(
            eq(productsTable.roomId, roomId),
            isNotNull(productsTable.snoozedUntil),
            inArray(
              productsTable.id,
              this.db
                .select({ productId: listItemsTable.productId })
                .from(listItemsTable)
                .where(justChecked),
            ),
          ),
        ),
    ]);
  }

  async saveUncheck(unchecked: ListItem, cancelledAt: string): Promise<void> {
    const { id, roomId } = unchecked;
    await this.db.batch([
      this.db
        .update(listItemsTable)
        .set({
          status: "unchecked",
          checkedAt: null,
          checkedBy: null,
          version: sql`${listItemsTable.version} + 1`,
          updatedAt: cancelledAt,
        })
        .where(
          and(
            eq(listItemsTable.id, id),
            eq(listItemsTable.roomId, roomId),
            eq(listItemsTable.status, "checked"),
          ),
        ),
      // 対応する有効な購入履歴だけを取り消す（解除が実際に行われた場合のみ）
      this.db
        .update(purchaseRecordsTable)
        .set({ cancelledAt })
        .where(
          and(
            eq(purchaseRecordsTable.listItemId, id),
            eq(purchaseRecordsTable.roomId, roomId),
            isNull(purchaseRecordsTable.cancelledAt),
            exists(
              this.db
                .select({ one: sql`1` })
                .from(listItemsTable)
                .where(
                  and(
                    eq(listItemsTable.id, id),
                    eq(listItemsTable.roomId, roomId),
                    eq(listItemsTable.status, "unchecked"),
                  ),
                ),
            ),
          ),
        ),
    ]);
  }
}

function displayName(row: { name: string | null; email: string }): string {
  return row.name?.trim() || row.email.split("@")[0] || row.email;
}

export class D1ShoppingReadModelStore implements ShoppingReadModelStore {
  constructor(private readonly db: AppDatabase) {}

  async getListItems(roomId: string): Promise<ListItemDto[]> {
    const rows = await this.db
      .select()
      .from(listItemsTable)
      .where(eq(listItemsTable.roomId, roomId))
      .orderBy(asc(listItemsTable.createdAt), asc(listItemsTable.id));
    return rows.map((row) => ({
      id: row.id,
      productId: row.productId,
      name: row.name,
      quantity: row.quantity,
      category: row.category as Category,
      status: row.status as ItemStatus,
      checkedAt: row.checkedAt,
      createdAt: row.createdAt,
    }));
  }

  private async listedProductIds(roomId: string): Promise<Set<string>> {
    const rows = await this.db
      .select({ productId: listItemsTable.productId })
      .from(listItemsTable)
      .where(eq(listItemsTable.roomId, roomId));
    return new Set(rows.flatMap((r) => (r.productId ? [r.productId] : [])));
  }

  private toProductDto(row: ProductRow, listed: Set<string>): ProductDto {
    return {
      id: row.id,
      name: row.name,
      category: row.category as Category,
      hidden: row.hidden,
      onList: listed.has(row.id),
      cycleMode: row.cycleMode as CycleMode,
      manualCycleDays: row.manualCycleDays,
    };
  }

  async listProducts(roomId: string, includeHidden: boolean): Promise<ProductDto[]> {
    const rows = await this.db
      .select()
      .from(productsTable)
      .where(
        includeHidden
          ? eq(productsTable.roomId, roomId)
          : and(eq(productsTable.roomId, roomId), eq(productsTable.hidden, false)),
      )
      .orderBy(asc(productsTable.name));
    const listed = await this.listedProductIds(roomId);
    return rows.map((row) => this.toProductDto(row, listed));
  }

  async getProductDetail(
    roomId: string,
    productId: string,
  ): Promise<{ product: ProductDto; purchases: PurchaseDto[] } | undefined> {
    const [row] = await this.db
      .select()
      .from(productsTable)
      .where(and(eq(productsTable.roomId, roomId), eq(productsTable.id, productId)))
      .limit(1);
    if (!row) return undefined;

    const listed = await this.listedProductIds(roomId);
    const purchaseRows = await this.db
      .select({
        id: purchaseRecordsTable.id,
        quantity: purchaseRecordsTable.quantity,
        purchasedAt: purchaseRecordsTable.purchasedAt,
        userName: usersTable.name,
        userEmail: usersTable.email,
      })
      .from(purchaseRecordsTable)
      .leftJoin(usersTable, eq(usersTable.id, purchaseRecordsTable.purchasedBy))
      .where(
        and(
          eq(purchaseRecordsTable.roomId, roomId),
          eq(purchaseRecordsTable.productId, productId),
          isNull(purchaseRecordsTable.cancelledAt),
        ),
      )
      .orderBy(desc(purchaseRecordsTable.purchasedAt));

    return {
      product: this.toProductDto(row, listed),
      purchases: purchaseRows.map((p) => ({
        id: p.id,
        quantity: p.quantity,
        purchasedAt: p.purchasedAt,
        purchasedByName: p.userEmail
          ? displayName({ name: p.userName, email: p.userEmail })
          : "不明",
      })),
    };
  }

  async getPredictionSources(roomId: string): Promise<PredictionSource[]> {
    const [productRows, purchaseRows, listed] = await Promise.all([
      this.db
        .select()
        .from(productsTable)
        .where(and(eq(productsTable.roomId, roomId), eq(productsTable.hidden, false))),
      this.db
        .select({
          productId: purchaseRecordsTable.productId,
          purchasedAt: purchaseRecordsTable.purchasedAt,
        })
        .from(purchaseRecordsTable)
        .where(
          and(eq(purchaseRecordsTable.roomId, roomId), isNull(purchaseRecordsTable.cancelledAt)),
        ),
      this.listedProductIds(roomId),
    ]);

    const purchasesByProduct = new Map<string, string[]>();
    for (const p of purchaseRows) {
      if (!p.productId) continue;
      const list = purchasesByProduct.get(p.productId) ?? [];
      list.push(p.purchasedAt);
      purchasesByProduct.set(p.productId, list);
    }

    return productRows
      .filter((row) => !listed.has(row.id))
      .map((row) => ({
        productId: row.id,
        name: row.name,
        category: row.category as Category,
        cycleMode: row.cycleMode as CycleMode,
        manualCycleDays: row.manualCycleDays,
        snoozedUntil: row.snoozedUntil,
        purchasedAt: purchasesByProduct.get(row.id) ?? [],
      }));
  }
}
