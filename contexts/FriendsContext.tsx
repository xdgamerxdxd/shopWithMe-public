import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import * as db from '../utils/database';
import { useAuth } from './AuthContext';

interface FriendEntry {
  id: string;
  userId: string;
  friendId: string;
  friendUsername: string;
  createdAt: string;
}

interface FriendRequestEntry {
  id: string;
  requesterId: string;
  requesterUsername: string;
  recipientId: string;
  status: string;
  createdAt: string;
}

interface FriendsContextType {
  friends: FriendEntry[];
  incomingRequests: FriendRequestEntry[];
  loading: boolean;
  refreshFriends: () => Promise<void>;
  sendFriendRequest: (username: string) => Promise<void>;
  acceptRequest: (requestId: string) => Promise<void>;
  rejectRequest: (requestId: string) => Promise<void>;
  removeFriend: (friendId: string) => Promise<void>;
}

const FriendsContext = createContext<FriendsContextType | undefined>(undefined);

export const FriendsProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [friends, setFriends] = useState<FriendEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [incomingRequests, setIncomingRequests] = useState<FriendRequestEntry[]>([]);

  const refreshFriends = useCallback(async () => {
    if (!user?.id) {
      setFriends([]);
      return;
    }
    try {
      const f = await db.getFriendsForUser(user.id);
      setFriends(f.map((row: any) => ({
        id: row.id,
        userId: row.userId,
        friendId: row.friendId,
        friendUsername: row.friendUsername,
        createdAt: row.createdAt,
      })));
    } catch (error) {
      console.error('Error loading friends:', error);
    }
  }, [user?.id]);

  const refreshIncomingRequests = useCallback(async () => {
    if (!user?.id) {
      setIncomingRequests([]);
      return;
    }
    try {
      const reqs = await db.getIncomingFriendRequests(user.id);
      setIncomingRequests(reqs.map((r: any) => ({
        id: r.id,
        requesterId: r.requesterId,
        requesterUsername: r.requesterUsername,
        recipientId: r.recipientId,
        status: r.status,
        createdAt: r.createdAt,
      })));
    } catch (error) {
      console.error('Error loading incoming friend requests:', error);
    }
  }, [user?.id]);

  const sendFriendRequest = useCallback(async (username: string) => {
    if (!user?.id) throw new Error('Must be logged in');
    const target = await db.getUserByUsername(username);
    if (!target) throw new Error('User not found');
    if (target.id === user.id) throw new Error('Cannot add yourself');
    await db.addFriend(user.id, target.id);
    // refresh incoming/outgoing lists
    await refreshIncomingRequests();
  }, [user?.id, refreshIncomingRequests]);

  const acceptRequest = useCallback(async (requestId: string) => {
    await db.respondToFriendRequest(requestId, true);
    await refreshIncomingRequests();
    await refreshFriends();
  }, [refreshIncomingRequests, refreshFriends]);

  const rejectRequest = useCallback(async (requestId: string) => {
    await db.respondToFriendRequest(requestId, false);
    await refreshIncomingRequests();
  }, [refreshIncomingRequests]);

  const removeFriend = useCallback(async (friendId: string) => {
    if (!user?.id) throw new Error('Must be logged in');
    await db.removeFriend(user.id, friendId);
    await refreshFriends();
  }, [user?.id, refreshFriends]);

  useEffect(() => {
    const init = async () => {
      try {
        await Promise.all([refreshFriends(), refreshIncomingRequests()]);
      } finally {
        setLoading(false);
      }
    };
    init();
  }, [refreshFriends, refreshIncomingRequests]);

  return (
    <FriendsContext.Provider value={{ friends, incomingRequests, loading, refreshFriends, sendFriendRequest, acceptRequest, rejectRequest, removeFriend }}>
      {children}
    </FriendsContext.Provider>
  );
};

export const useFriends = () => {
  const ctx = useContext(FriendsContext);
  if (!ctx) throw new Error('useFriends must be used within FriendsProvider');
  return ctx;
};
