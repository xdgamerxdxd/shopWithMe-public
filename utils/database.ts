import * as SQLite from 'expo-sqlite';

let db: SQLite.SQLiteDatabase | null = null;

const getDatabase = async (): Promise<SQLite.SQLiteDatabase> => {
  if (!db) {
    db = await SQLite.openDatabaseAsync('shopWithMe.db');
  }
  return db;
};

export const initDatabase = async (): Promise<void> => {
  const database = await getDatabase();
  await database.execAsync(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS carts (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      name TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      updatedAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS cart_items (
      id TEXT PRIMARY KEY,
      cartId TEXT NOT NULL,
      name TEXT NOT NULL,
      quantity INTEGER NOT NULL DEFAULT 1,
      purchased INTEGER NOT NULL DEFAULT 0,
      price REAL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (cartId) REFERENCES carts(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      price REAL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      username TEXT NOT NULL UNIQUE,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      createdAt TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      token TEXT NOT NULL UNIQUE,
      createdAt TEXT NOT NULL,
      expiresAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE
    );
    CREATE TABLE IF NOT EXISTS friends (
      id TEXT PRIMARY KEY,
      userId TEXT NOT NULL,
      friendId TEXT NOT NULL,
      createdAt TEXT NOT NULL,
      FOREIGN KEY (userId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (friendId) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(userId, friendId)
    );
    CREATE TABLE IF NOT EXISTS friend_requests (
      id TEXT PRIMARY KEY,
      requesterId TEXT NOT NULL,
      recipientId TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending', -- pending, accepted, rejected
      createdAt TEXT NOT NULL,
      FOREIGN KEY (requesterId) REFERENCES users(id) ON DELETE CASCADE,
      FOREIGN KEY (recipientId) REFERENCES users(id) ON DELETE CASCADE,
      UNIQUE(requesterId, recipientId)
    );
  `);
  
  // Migrate existing tables to add new columns if they don't exist
  try {
    await database.execAsync(`
      ALTER TABLE cart_items ADD COLUMN purchased INTEGER NOT NULL DEFAULT 0;
    `);
  } catch {
    // Column already exists, ignore error
  }
  
  try {
    await database.execAsync(`
      ALTER TABLE cart_items ADD COLUMN price REAL;
    `);
  } catch {
    // Column already exists, ignore error
  }
  
  try {
    await database.execAsync(`
      ALTER TABLE carts ADD COLUMN userId TEXT;
    `);
  } catch {
    // Column already exists, ignore error
  }
};

export const getAllCarts = async (userId: string): Promise<any[]> => {
  const database = await getDatabase();
  const result = await database.getAllAsync<any>(
    'SELECT * FROM carts WHERE userId = ? ORDER BY updatedAt DESC;',
    [userId]
  );
  return result;
};

export const getCartsByUserId = async (userId: string): Promise<any[]> => {
  return getAllCarts(userId);
};

export const createCart = async (name: string, userId: string): Promise<string> => {
  const database = await getDatabase();
  const id = `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  
  await database.runAsync(
    'INSERT INTO carts (id, userId, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?);',
    [id, userId, name, now, now]
  );
  
  return id;
};

export const deleteCart = async (cartId: string): Promise<void> => {
  const database = await getDatabase();
  
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM cart_items WHERE cartId = ?;', [cartId]);
    await database.runAsync('DELETE FROM carts WHERE id = ?;', [cartId]);
  });
};

export const getCartItems = async (cartId: string): Promise<any[]> => {
  const database = await getDatabase();
  const result = await database.getAllAsync<any>(
    'SELECT * FROM cart_items WHERE cartId = ? ORDER BY createdAt DESC;',
    [cartId]
  );
  return result;
};

export const addCartItem = async (
  cartId: string,
  name: string,
  quantity: number = 1,
  price?: number | null
): Promise<string> => {
  const database = await getDatabase();
  const id = `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  
  await database.runAsync(
    'INSERT INTO cart_items (id, cartId, name, quantity, purchased, price, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?);',
    [id, cartId, name, quantity, 0, price ?? null, now]
  );
  
  await updateCartTimestamp(cartId);
  return id;
};

export const removeCartItem = async (itemId: string): Promise<void> => {
  const database = await getDatabase();
  
  const result = await database.getFirstAsync<{ cartId: string }>(
    'SELECT cartId FROM cart_items WHERE id = ?;',
    [itemId]
  );
  
  const cartId = result?.cartId;
  
  await database.runAsync('DELETE FROM cart_items WHERE id = ?;', [itemId]);
  
  if (cartId) {
    await updateCartTimestamp(cartId);
  }
};

export const updateCartItemQuantity = async (
  itemId: string,
  quantity: number
): Promise<void> => {
  const database = await getDatabase();
  
  const result = await database.getFirstAsync<{ cartId: string }>(
    'SELECT cartId FROM cart_items WHERE id = ?;',
    [itemId]
  );
  
  const cartId = result?.cartId;
  
  await database.runAsync(
    'UPDATE cart_items SET quantity = ? WHERE id = ?;',
    [quantity, itemId]
  );
  
  if (cartId) {
    await updateCartTimestamp(cartId);
  }
};

export const toggleItemPurchased = async (
  itemId: string,
  purchased: boolean
): Promise<void> => {
  const database = await getDatabase();
  
  const result = await database.getFirstAsync<{ cartId: string }>(
    'SELECT cartId FROM cart_items WHERE id = ?;',
    [itemId]
  );
  
  const cartId = result?.cartId;
  
  await database.runAsync(
    'UPDATE cart_items SET purchased = ? WHERE id = ?;',
    [purchased ? 1 : 0, itemId]
  );
  
  if (cartId) {
    await updateCartTimestamp(cartId);
  }
};

// Friends management
// addFriend now creates a friend request (requester -> recipient) with status pending
export const addFriend = async (requesterId: string, recipientId: string): Promise<string> => {
  const database = await getDatabase();
  const id = `friendreq_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  try {
    await database.runAsync(
      'INSERT INTO friend_requests (id, requesterId, recipientId, status, createdAt) VALUES (?, ?, ?, ?, ?);',
      [id, requesterId, recipientId, 'pending', now]
    );
    return id;
  } catch (error: any) {
    if (error.message?.includes('UNIQUE constraint')) {
      throw new Error('Friend request already sent');
    }
    throw error;
  }
};

export const getIncomingFriendRequests = async (userId: string): Promise<any[]> => {
  const database = await getDatabase();
  const result = await database.getAllAsync<any>(
    `SELECT fr.id, fr.requesterId, fr.recipientId, fr.status, fr.createdAt, u.username as requesterUsername
     FROM friend_requests fr
     JOIN users u ON fr.requesterId = u.id
     WHERE fr.recipientId = ? AND fr.status = 'pending'
     ORDER BY fr.createdAt DESC;`,
    [userId]
  );
  return result;
};

export const respondToFriendRequest = async (requestId: string, accept: boolean): Promise<void> => {
  const database = await getDatabase();
  const now = new Date().toISOString();
  await database.withTransactionAsync(async () => {
    const req = await database.getFirstAsync<any>('SELECT requesterId, recipientId FROM friend_requests WHERE id = ?;', [requestId]);
    if (!req) throw new Error('Friend request not found');

    if (accept) {
      // Insert mutual friend records (both directions)
      const fid1 = `friend_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      const fid2 = `friend_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await database.runAsync('INSERT OR IGNORE INTO friends (id, userId, friendId, createdAt) VALUES (?, ?, ?, ?);', [fid1, req.requesterId, req.recipientId, now]);
      await database.runAsync('INSERT OR IGNORE INTO friends (id, userId, friendId, createdAt) VALUES (?, ?, ?, ?);', [fid2, req.recipientId, req.requesterId, now]);
      await database.runAsync('UPDATE friend_requests SET status = ? WHERE id = ?;', ['accepted', requestId]);
    } else {
      await database.runAsync('UPDATE friend_requests SET status = ? WHERE id = ?;', ['rejected', requestId]);
    }
  });
};

export const getFriendsForUser = async (userId: string): Promise<any[]> => {
  const database = await getDatabase();
  const result = await database.getAllAsync<any>(
    `SELECT f.id, f.userId, f.friendId, f.createdAt, u.username as friendUsername
     FROM friends f
     JOIN users u ON f.friendId = u.id
     WHERE f.userId = ?
     ORDER BY f.createdAt DESC;`,
    [userId]
  );
  return result;
};

export const removeFriend = async (userId: string, friendId: string): Promise<void> => {
  const database = await getDatabase();
  await database.withTransactionAsync(async () => {
    await database.runAsync('DELETE FROM friends WHERE userId = ? AND friendId = ?;', [userId, friendId]);
    await database.runAsync('DELETE FROM friends WHERE userId = ? AND friendId = ?;', [friendId, userId]);
  });
};

export const getUserByUsername = async (username: string): Promise<any | null> => {
  const database = await getDatabase();
  const result = await database.getFirstAsync<any>(
    'SELECT id, username, email, createdAt FROM users WHERE username = ?;',
    [username]
  );
  return result || null;
};

// Copy a cart (and its items) from sourceCartId to a new cart owned by targetUserId.
export const copyCartToUser = async (sourceCartId: string, targetUserId: string, newCartName?: string): Promise<string> => {
  const database = await getDatabase();
  // Get source cart
  const sourceCart = await database.getFirstAsync<any>('SELECT * FROM carts WHERE id = ?;', [sourceCartId]);
  if (!sourceCart) throw new Error('Source cart not found');

  const cartName = newCartName ?? `${sourceCart.name} (copy)`;
  const newCartId = `cart_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();

  await database.withTransactionAsync(async () => {
    await database.runAsync(
      'INSERT INTO carts (id, userId, name, createdAt, updatedAt) VALUES (?, ?, ?, ?, ?);',
      [newCartId, targetUserId, cartName, now, now]
    );

    const items = await database.getAllAsync<any>('SELECT name, quantity, purchased, price, createdAt FROM cart_items WHERE cartId = ?;', [sourceCartId]);
    for (const it of items) {
      const id = `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      await database.runAsync(
        'INSERT INTO cart_items (id, cartId, name, quantity, purchased, price, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?);',
        [id, newCartId, it.name, it.quantity, it.purchased ?? 0, it.price ?? null, it.createdAt || now]
      );
      // slight delay-ish unique generation
      await new Promise((r) => setTimeout(r, 0));
    }
  });

  return newCartId;
};

const updateCartTimestamp = async (cartId: string): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE carts SET updatedAt = ? WHERE id = ?;',
    [new Date().toISOString(), cartId]
  );
};

export const updateCartName = async (cartId: string, name: string): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE carts SET name = ?, updatedAt = ? WHERE id = ?;',
    [name, new Date().toISOString(), cartId]
  );
};

// Items management functions
export const getAllItems = async (): Promise<any[]> => {
  const database = await getDatabase();
  const result = await database.getAllAsync<any>(
    'SELECT * FROM items ORDER BY name ASC;'
  );
  return result;
};

export const addItem = async (
  name: string,
  price?: number | null
): Promise<string> => {
  const database = await getDatabase();
  const id = `item_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  
  await database.runAsync(
    'INSERT INTO items (id, name, price, createdAt) VALUES (?, ?, ?, ?);',
    [id, name, price ?? null, now]
  );
  
  return id;
};

export const removeItem = async (itemId: string): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM items WHERE id = ?;', [itemId]);
};

export const updateItem = async (
  itemId: string,
  name: string,
  price?: number | null
): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync(
    'UPDATE items SET name = ?, price = ? WHERE id = ?;',
    [name, price ?? null, itemId]
  );
};

// Simple hash function for passwords (in production, use proper bcrypt or similar)
const simpleHash = (str: string): string => {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash; // Convert to 32bit integer
  }
  return Math.abs(hash).toString(36);
};

// Authentication functions
export const registerUser = async (
  username: string,
  email: string,
  password: string
): Promise<string> => {
  const database = await getDatabase();
  const id = `user_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const now = new Date().toISOString();
  const passwordHash = simpleHash(password);
  
  try {
    await database.runAsync(
      'INSERT INTO users (id, username, email, password_hash, createdAt) VALUES (?, ?, ?, ?, ?);',
      [id, username, email, passwordHash, now]
    );
    return id;
  } catch (error: any) {
    if (error.message?.includes('UNIQUE constraint')) {
      if (error.message.includes('username')) {
        throw new Error('Username already exists');
      } else if (error.message.includes('email')) {
        throw new Error('Email already exists');
      }
    }
    throw error;
  }
};

export const loginUser = async (
  usernameOrEmail: string,
  password: string
): Promise<{ userId: string; token: string } | null> => {
  const database = await getDatabase();
  const passwordHash = simpleHash(password);
  
  // Try to find user by username or email
  const user = await database.getFirstAsync<{ id: string; username: string }>(
    'SELECT id, username FROM users WHERE (username = ? OR email = ?) AND password_hash = ?;',
    [usernameOrEmail, usernameOrEmail, passwordHash]
  );
  
  if (!user) {
    return null;
  }
  
  // Create session
  const sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const token = `${user.id}_${Date.now()}_${Math.random().toString(36).substr(2, 16)}`;
  const now = new Date();
  const expiresAt = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
  
  await database.runAsync(
    'INSERT INTO sessions (id, userId, token, createdAt, expiresAt) VALUES (?, ?, ?, ?, ?);',
    [sessionId, user.id, token, now.toISOString(), expiresAt.toISOString()]
  );
  
  return { userId: user.id, token };
};

export const validateSession = async (token: string): Promise<{ userId: string; username: string } | null> => {
  const database = await getDatabase();
  const now = new Date().toISOString();
  
  const result = await database.getFirstAsync<{ userId: string; username: string }>(
    `SELECT s.userId, u.username 
     FROM sessions s 
     JOIN users u ON s.userId = u.id 
     WHERE s.token = ? AND s.expiresAt > ?;`,
    [token, now]
  );
  
  return result || null;
};

export const logoutUser = async (token: string): Promise<void> => {
  const database = await getDatabase();
  await database.runAsync('DELETE FROM sessions WHERE token = ?;', [token]);
};