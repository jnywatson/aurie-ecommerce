import React, { createContext, useContext, useEffect, useState, useCallback, useMemo } from 'react';
import { apiRequest } from '../lib/api';
import type { CartItem, Product } from '../types';

const STORAGE_KEY = 'aurie_cart_v1';

interface CartContextValue {
  items: CartItem[];
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  addItem: (item: CartItem, openDrawer?: boolean) => void;
  updateQuantity: (productId: string, variantId: string | null | undefined, qty: number) => void;
  removeItem: (productId: string, variantId?: string | null) => void;
  clearCart: () => void;
  itemCount: number;
  subtotalFcfa: number;
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadInitialCart);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiRequest<{ products: Product[] }>('/storefront/products')
      .then(({ products }) => {
        if (cancelled) return;
        const productsById = new Map((products || []).map((product) => [product.id, product]));
        setItems((previous) =>
          previous.flatMap((item) => {
            const product = productsById.get(item.productId);
            if (!product) return [];

            const variant = item.variantId
              ? product.variants?.find((candidate) => candidate.id === item.variantId && candidate.isActive)
              : product.variants?.find((candidate) => candidate.isDefault && candidate.isActive);
            if (item.variantId && !variant) return [];

            return [{
              ...item,
              slug: product.slug,
              name: product.name,
              variantId: variant?.id ?? null,
              variantLabel: variant?.label ?? product.volume,
              unitPriceFcfa: variant?.priceFcfa ?? product.priceFcfa,
              imageUrl: product.images?.[0] ?? item.imageUrl,
              maxStock: variant?.availableStock ?? product.availableStock ?? item.maxStock,
            }];
          })
        );
      })
      .catch(() => {
        // Conserver le panier local si le catalogue est momentanément inaccessible.
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const addItem = useCallback(
    (incoming: CartItem, openDrawer = true) => {
      setItems((prev) => {
        const key = `${incoming.productId}::${incoming.variantId ?? ''}`;
        const existingIdx = prev.findIndex(
          (i) => `${i.productId}::${i.variantId ?? ''}` === key
        );
        if (existingIdx >= 0) {
          const updated = [...prev];
          const nextQty = Math.min(
            incoming.maxStock > 0 ? incoming.maxStock : 99,
            updated[existingIdx].quantity + incoming.quantity
          );
          updated[existingIdx] = {
            ...updated[existingIdx],
            ...incoming,
            quantity: nextQty,
          };
          return updated;
        }
        return [...prev, incoming];
      });
      showToast(`${incoming.name} ajouté au panier`);
      if (openDrawer) setDrawerOpen(true);
    },
    [showToast]
  );

  const updateQuantity = useCallback(
    (productId: string, variantId: string | null | undefined, qty: number) => {
      if (qty <= 0) {
        setItems((prev) =>
          prev.filter(
            (i) => !(i.productId === productId && (i.variantId ?? null) === (variantId ?? null))
          )
        );
        return;
      }
      setItems((prev) =>
        prev.map((i) => {
          if (i.productId === productId && (i.variantId ?? null) === (variantId ?? null)) {
            return { ...i, quantity: Math.min(i.maxStock > 0 ? i.maxStock : 99, qty) };
          }
          return i;
        })
      );
    },
    []
  );

  const removeItem = useCallback((productId: string, variantId?: string | null) => {
    setItems((prev) =>
      prev.filter(
        (i) => !(i.productId === productId && (i.variantId ?? null) === (variantId ?? null))
      )
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = useMemo(() => items.reduce((sum, i) => sum + i.quantity, 0), [items]);
  const subtotalFcfa = useMemo(
    () => items.reduce((sum, i) => sum + i.unitPriceFcfa * i.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        drawerOpen,
        setDrawerOpen,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        itemCount,
        subtotalFcfa,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart doit être utilisé dans CartProvider');
  return ctx;
}
