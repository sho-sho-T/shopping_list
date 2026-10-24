import type { Category, ProductDto, ShoppingListDto } from "@contracts/shopping-public";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import type { QueryKey } from "@tanstack/react-query";

import { useToast } from "~/public/components/ui/toast";
import {
  predictionsQueryOptions,
  productsQueryOptions,
  shoppingListQueryOptions,
  SHOPPING_KEY,
} from "~/public/lib/queries";
import {
  addItem,
  addProductToList,
  checkItem,
  clearCheckedItems,
  hideProduct,
  removeItem,
  setProductCycle,
  snoozePrediction,
  uncheckItem,
  unhideProduct,
  updateItem,
  updateProduct,
} from "~/server/features/shopping/shopping";

/**
 * 画面にすぐ反映する（楽観的更新）。失敗したら元に戻してトーストで知らせる。
 * 成功・失敗どちらでも、サーバーの最新状態を取り直して整合させる。
 */
function useOptimisticMutation<TVariables>(
  mutationFn: (variables: TVariables) => Promise<unknown>,
  optimistic?: { key: QueryKey; update: (current: never, variables: TVariables) => unknown },
) {
  const queryClient = useQueryClient();
  const toast = useToast();

  return useMutation({
    mutationFn,
    onMutate: async (variables: TVariables) => {
      if (!optimistic) return { previous: undefined };
      await queryClient.cancelQueries({ queryKey: optimistic.key });
      const previous = queryClient.getQueryData(optimistic.key);
      if (previous !== undefined) {
        queryClient.setQueryData(optimistic.key, optimistic.update(previous as never, variables));
      }
      return { previous };
    },
    onError: (_error, _variables, context) => {
      if (optimistic && context?.previous !== undefined) {
        queryClient.setQueryData(optimistic.key, context.previous);
      }
      toast({ message: "うまくいきませんでした。最新の状態に更新します" });
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: SHOPPING_KEY }),
  });
}

const listKey = shoppingListQueryOptions.queryKey;
const predictionsKey = predictionsQueryOptions.queryKey;
const productsKey = productsQueryOptions.queryKey;

export function useAddItem() {
  return useOptimisticMutation(
    (input: { name: string; quantity?: number; category?: Category; saveAsProduct?: boolean }) =>
      addItem({ data: input }),
  );
}

export function useAddProductToList() {
  return useOptimisticMutation((productId: string) => addProductToList({ data: { productId } }), {
    key: predictionsKey,
    update: (current: { productId: string }[], productId) =>
      current.filter((p) => p.productId !== productId),
  });
}

export function useCheckItem() {
  return useOptimisticMutation((itemId: string) => checkItem({ data: { itemId } }), {
    key: listKey,
    update: (current: ShoppingListDto, itemId) => ({
      items: current.items.map((item) =>
        item.id === itemId
          ? { ...item, status: "checked" as const, checkedAt: new Date().toISOString() }
          : item,
      ),
    }),
  });
}

export function useUncheckItem() {
  return useOptimisticMutation((itemId: string) => uncheckItem({ data: { itemId } }), {
    key: listKey,
    update: (current: ShoppingListDto, itemId) => ({
      items: current.items.map((item) =>
        item.id === itemId ? { ...item, status: "unchecked" as const, checkedAt: null } : item,
      ),
    }),
  });
}

export function useRemoveItem() {
  return useOptimisticMutation((itemId: string) => removeItem({ data: { itemId } }), {
    key: listKey,
    update: (current: ShoppingListDto, itemId) => ({
      items: current.items.filter((item) => item.id !== itemId),
    }),
  });
}

export function useClearCheckedItems() {
  return useOptimisticMutation<void>(() => clearCheckedItems(), {
    key: listKey,
    update: (current: ShoppingListDto) => ({
      items: current.items.filter((item) => item.status !== "checked"),
    }),
  });
}

export function useUpdateItem() {
  return useOptimisticMutation(
    (input: { itemId: string; quantity?: number; category?: Category }) =>
      updateItem({ data: input }),
    {
      key: listKey,
      update: (current: ShoppingListDto, input) => ({
        items: current.items.map((item) =>
          item.id === input.itemId
            ? {
                ...item,
                quantity: input.quantity ?? item.quantity,
                category: input.category ?? item.category,
              }
            : item,
        ),
      }),
    },
  );
}

export function useUpdateProduct() {
  return useOptimisticMutation((input: { productId: string; name?: string; category?: Category }) =>
    updateProduct({ data: input }),
  );
}

export function useSetProductCycle() {
  return useOptimisticMutation(
    (input: { productId: string; mode: "auto" | "manual"; manualCycleDays?: number }) =>
      setProductCycle({ data: input }),
  );
}

export function useHideProduct() {
  return useOptimisticMutation((productId: string) => hideProduct({ data: { productId } }), {
    key: productsKey,
    update: (current: ProductDto[], productId) => current.filter((p) => p.id !== productId),
  });
}

export function useUnhideProduct() {
  return useOptimisticMutation((productId: string) => unhideProduct({ data: { productId } }));
}

export function useSnoozePrediction() {
  return useOptimisticMutation((productId: string) => snoozePrediction({ data: { productId } }), {
    key: predictionsKey,
    update: (current: { productId: string }[], productId) =>
      current.filter((p) => p.productId !== productId),
  });
}
