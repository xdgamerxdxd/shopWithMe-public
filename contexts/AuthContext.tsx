import AsyncStorage from '@react-native-async-storage/async-storage';
import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { User } from '../types/cart';
import * as db from '../utils/database';

interface AuthContextType {
  user: User | null;
  token: string | null;
  loading: boolean;
  register: (username: string, email: string, password: string) => Promise<void>;
  login: (usernameOrEmail: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const TOKEN_KEY = '@shopWithMe:token';
const USER_KEY = '@shopWithMe:user';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const loadStoredAuth = useCallback(async () => {
    try {
      const storedToken = await AsyncStorage.getItem(TOKEN_KEY);
      const storedUser = await AsyncStorage.getItem(USER_KEY);
      
      if (storedToken && storedUser) {
        const session = await db.validateSession(storedToken);
        if (session) {
          const userData = JSON.parse(storedUser);
          setToken(storedToken);
          setUser(userData);
        } else {
          // Invalid session, clear storage
          await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
        }
      }
    } catch (error) {
      console.error('Error loading stored auth:', error);
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStoredAuth();
  }, [loadStoredAuth]);

  const login = useCallback(async (usernameOrEmail: string, password: string) => {
    try {
      const result = await db.loginUser(usernameOrEmail, password);
      if (!result) {
        throw new Error('Invalid username/email or password');
      }
      
      const session = await db.validateSession(result.token);
      if (!session) {
        throw new Error('Session validation failed');
      }
      
      const userData: User = {
        id: session.userId,
        username: session.username,
        email: '', // We don't store email in session for security
        createdAt: new Date().toISOString(),
      };
      
      setToken(result.token);
      setUser(userData);
      
      await AsyncStorage.setItem(TOKEN_KEY, result.token);
      await AsyncStorage.setItem(USER_KEY, JSON.stringify(userData));
    } catch (error: any) {
      throw new Error(error.message || 'Login failed');
    }
  }, []);

  const register = useCallback(async (username: string, email: string, password: string) => {
    try {
      const userId = await db.registerUser(username, email, password);
      // Auto-login after registration
      await login(username, password);
    } catch (error: any) {
      throw new Error(error.message || 'Registration failed');
    }
  }, [login]);

  const logout = useCallback(async () => {
    try {
      if (token) {
        await db.logoutUser(token);
      }
      setToken(null);
      setUser(null);
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    } catch (error) {
      console.error('Error logging out:', error);
      // Clear anyway
      setToken(null);
      setUser(null);
      await AsyncStorage.multiRemove([TOKEN_KEY, USER_KEY]);
    }
  }, [token]);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        register,
        login,
        logout,
        isAuthenticated: !!user && !!token,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
