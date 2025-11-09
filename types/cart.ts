export interface CartItem {
  id: string;
  cartId: string;
  name: string;
  quantity: number;
  purchased: number; // SQLite stores as INTEGER (0 or 1)
  price?: number | null; // Optional price
  createdAt: string;
}

export interface Cart {
  id: string;
  userId: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

export interface Item {
  id: string;
  name: string;
  price?: number | null; // Optional default price
  createdAt: string;
}

export interface User {
  id: string;
  username: string;
  email: string;
  createdAt: string;
}

export interface Friend {
  id: string;
  userId: string;
  friendId: string;
  createdAt: string;
}
