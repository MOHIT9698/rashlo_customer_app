
import { createContext, ReactNode, useContext, useState } from 'react';

export interface CartEntry {
  cartItemId: string;       // Temporary frontend-generated unique ID
  itemId: string;           // Backend/catalog item ID
  itemName: string;
  categoryId: string;
  brand?: string;
  brandIsCustom?: boolean;  // the customer typed this brand in (not one from the list)
  quantity: string;
  count: number;
  isCustom?: boolean;
}

interface CartContextType {
  cart: CartEntry[];
  addToCart: (entry: Omit<CartEntry, 'cartItemId' | 'count'>) => void;
  updateCartItem: (cartItemId: string, updates: Partial<CartEntry>) => void;
  removeFromCart: (cartItemId: string) => void;
  clearCart: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: ReactNode }) {
  const [cart, setCart] = useState<CartEntry[]>([]);

  function addToCart(entry: Omit<CartEntry, 'cartItemId' | 'count'>) {
    setCart((prev) => {
      const existingIndex = prev.findIndex(
        (c) =>
          c.itemId === entry.itemId &&
          c.brand === entry.brand &&
          c.quantity === entry.quantity
      );

      if (existingIndex !== -1) {
        const updated = [...prev];

        updated[existingIndex] = {
          ...updated[existingIndex],
          count: updated[existingIndex].count + 1,
        };

        return updated;
      }

      return [
        ...prev,
        {
          ...entry,
          cartItemId: `cart-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          count: 1,
        },
      ];
    });
  }

  function updateCartItem(
    cartItemId: string,
    updates: Partial<CartEntry>
  ) {
    setCart((prev) =>
      prev.map((c) =>
        c.cartItemId === cartItemId ? { ...c, ...updates } : c
      )
    );
  }

  function removeFromCart(cartItemId: string) {
    setCart((prev) =>
      prev.filter((c) => c.cartItemId !== cartItemId)
    );
  }

  function clearCart() {
    setCart([]);
  }

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        updateCartItem,
        removeFromCart,
        clearCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error('useCart must be used inside a CartProvider');
  }

  return ctx;
}
