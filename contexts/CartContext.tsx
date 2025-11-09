import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { Cart, CartItem, Item } from '../types/cart';
import * as db from '../utils/database';
import { useAuth } from './AuthContext';

interface CartContextType {
  carts: Cart[];
  cartItems: Record<string, CartItem[]>;
  items: Item[];
  loading: boolean;
  refreshCarts: () => Promise<void>;
  createCart: (name: string) => Promise<string>;
  deleteCart: (cartId: string) => Promise<void>;
  renameCart: (cartId: string, newName: string) => Promise<void>;
  refreshCartItems: (cartId: string) => Promise<void>;
  addItem: (cartId: string, name: string, quantity?: number, price?: number | null) => Promise<void>;
  removeItem: (itemId: string) => Promise<void>;
  updateItemQuantity: (itemId: string, quantity: number) => Promise<void>;
  toggleItemPurchased: (itemId: string, purchased: boolean) => Promise<void>;
  refreshItems: () => Promise<void>;
  addMasterItem: (name: string, price?: number | null) => Promise<void>;
  removeMasterItem: (itemId: string) => Promise<void>;
  updateMasterItem: (itemId: string, name: string, price?: number | null) => Promise<void>;
  copyCartFromUser: (sourceCartId: string, newCartName?: string) => Promise<string>;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export const CartProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [carts, setCarts] = useState<Cart[]>([]);
  const [cartItems, setCartItems] = useState<Record<string, CartItem[]>>({});
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);

  const refreshCarts = useCallback(async () => {
    if (!user?.id) {
      setCarts([]);
      return;
    }
    try {
      const allCarts = await db.getAllCarts(user.id);
      setCarts(allCarts);
    } catch (error) {
      console.error('Error refreshing carts:', error);
    }
  }, [user?.id]);

  const refreshCartItems = useCallback(async (cartId: string) => {
    try {
      const items = await db.getCartItems(cartId);
      setCartItems((prev) => ({
        ...prev,
        [cartId]: items,
      }));
    } catch (error) {
      console.error('Error refreshing cart items:', error);
    }
  }, []);

  const createCart = useCallback(async (name: string) => {
    if (!user?.id) {
      throw new Error('User must be logged in to create carts');
    }
    try {
      const cartId = await db.createCart(name, user.id);
      await refreshCarts();
      return cartId;
    } catch (error) {
      console.error('Error creating cart:', error);
      throw error;
    }
  }, [user?.id, refreshCarts]);

  const deleteCart = useCallback(async (cartId: string) => {
    try {
      await db.deleteCart(cartId);
      setCartItems((prev) => {
        const updated = { ...prev };
        delete updated[cartId];
        return updated;
      });
      await refreshCarts();
    } catch (error) {
      console.error('Error deleting cart:', error);
      throw error;
    }
  }, [refreshCarts]);

  const renameCart = useCallback(async (cartId: string, newName: string) => {
    try {
      await db.updateCartName(cartId, newName);
      await refreshCarts();
    } catch (error) {
      console.error('Error renaming cart:', error);
      throw error;
    }
  }, [refreshCarts]);

  const addItem = useCallback(async (cartId: string, name: string, quantity: number = 1, price?: number | null) => {
    try {
      await db.addCartItem(cartId, name, quantity, price);
      await refreshCartItems(cartId);
      await refreshCarts();
    } catch (error) {
      console.error('Error adding item:', error);
      throw error;
    }
  }, [refreshCartItems, refreshCarts]);

  const removeItem = useCallback(async (itemId: string) => {
    try {
      const item = Object.values(cartItems)
        .flat()
        .find((i) => i.id === itemId);
      if (item) {
        await db.removeCartItem(itemId);
        await refreshCartItems(item.cartId);
        await refreshCarts();
      }
    } catch (error) {
      console.error('Error removing item:', error);
      throw error;
    }
  }, [cartItems, refreshCartItems, refreshCarts]);

  const updateItemQuantity = useCallback(async (itemId: string, quantity: number) => {
    try {
      const item = Object.values(cartItems)
        .flat()
        .find((i) => i.id === itemId);
      if (item) {
        await db.updateCartItemQuantity(itemId, quantity);
        await refreshCartItems(item.cartId);
        await refreshCarts();
      }
    } catch (error) {
      console.error('Error updating item quantity:', error);
      throw error;
    }
  }, [cartItems, refreshCartItems, refreshCarts]);

  const toggleItemPurchased = useCallback(async (itemId: string, purchased: boolean) => {
    try {
      const item = Object.values(cartItems)
        .flat()
        .find((i) => i.id === itemId);
      if (item) {
        await db.toggleItemPurchased(itemId, purchased);
        await refreshCartItems(item.cartId);
        await refreshCarts();
      }
    } catch (error) {
      console.error('Error toggling item purchased status:', error);
      throw error;
    }
  }, [cartItems, refreshCartItems, refreshCarts]);

  const refreshItems = useCallback(async () => {
    try {
      const allItems = await db.getAllItems();
      setItems(allItems);
    } catch (error) {
      console.error('Error refreshing items:', error);
    }
  }, []);

  const addMasterItem = useCallback(async (name: string, price?: number | null) => {
    try {
      await db.addItem(name, price);
      await refreshItems();
    } catch (error) {
      console.error('Error adding master item:', error);
      throw error;
    }
  }, [refreshItems]);

  const removeMasterItem = useCallback(async (itemId: string) => {
    try {
      await db.removeItem(itemId);
      await refreshItems();
    } catch (error) {
      console.error('Error removing master item:', error);
      throw error;
    }
  }, [refreshItems]);

  const updateMasterItem = useCallback(async (itemId: string, name: string, price?: number | null) => {
    try {
      await db.updateItem(itemId, name, price);
      await refreshItems();
    } catch (error) {
      console.error('Error updating master item:', error);
      throw error;
    }
  }, [refreshItems]);

  const copyCartFromUser = useCallback(async (sourceCartId: string, newCartName?: string) => {
    if (!user?.id) {
      throw new Error('User must be logged in to copy carts');
    }
    try {
      const newCartId = await db.copyCartToUser(sourceCartId, user.id, newCartName);
      // Refresh local state
      await refreshCarts();
      await refreshCartItems(newCartId);
      return newCartId;
    } catch (error) {
      console.error('Error copying cart:', error);
      throw error;
    }
  }, [user?.id, refreshCarts, refreshCartItems]);

  useEffect(() => {
    const initialize = async () => {
      try {
        await db.initDatabase();
        await refreshCarts();
        await refreshItems();
      } catch (error) {
        console.error('Error initializing database:', error);
      } finally {
        setLoading(false);
      }
    };
    initialize();
  }, [refreshCarts, refreshItems]);

  // Refresh carts when user changes
  useEffect(() => {
    refreshCarts();
  }, [user?.id, refreshCarts]);

  return (
    <CartContext.Provider
      value={{
        carts,
        cartItems,
        items,
        loading,
        refreshCarts,
        createCart,
        deleteCart,
  renameCart,
        refreshCartItems,
        addItem,
        removeItem,
        updateItemQuantity,
        toggleItemPurchased,
        refreshItems,
        addMasterItem,
        removeMasterItem,
        updateMasterItem,
        copyCartFromUser,
      }}
    >
      {children}
    </CartContext.Provider>
  );
};

export const useCart = () => {
  const context = useContext(CartContext);
  if (context === undefined) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
};
