import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Modal, SafeAreaView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useCart } from '../contexts/CartContext';
import { useFriends } from '../contexts/FriendsContext';
import * as db from '../utils/database';

export default function FriendsScreen() {
  const { friends, incomingRequests, loading, sendFriendRequest, acceptRequest, rejectRequest, removeFriend, refreshFriends } = useFriends();
  const { copyCartFromUser, carts, createCart, addItem, refreshCarts } = useCart();
  const [username, setUsername] = useState('');
  const [loadingAdd, setLoadingAdd] = useState(false);
  const [friendCarts, setFriendCarts] = useState<Record<string, any[]>>({});
  const [previewVisible, setPreviewVisible] = useState(false);
  const [previewItems, setPreviewItems] = useState<any[]>([]);
  const [previewCartName, setPreviewCartName] = useState<string | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);

  useEffect(() => {
    const loadCarts = async () => {
      const map: Record<string, any[]> = {};
      for (const f of friends) {
        try {
          const carts = await db.getCartsByUserId(f.friendId);
          map[f.friendId] = carts;
        } catch {
          map[f.friendId] = [];
        }
      }
      setFriendCarts(map);
    };
    loadCarts();
  }, [friends]);

  const handleAdd = async () => {
    if (!username.trim()) return;
    setLoadingAdd(true);
    try {
      await sendFriendRequest(username.trim());
      setUsername('');
      await refreshFriends();
      Alert.alert('Friend added');
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add friend');
    } finally {
      setLoadingAdd(false);
    }
  };

  const handleCopyCart = async (sourceCartId: string, sourceCartName: string) => {
    // open copy modal to optionally rename
    setCopyModalCartId(sourceCartId);
    setCopyModalVisible(true);
    setCopyModalDefaultName(sourceCartName ?? null);
    setCopyModalName('');
  };

  // copy modal state
  const [copyModalVisible, setCopyModalVisible] = useState(false);
  const [copyModalCartId, setCopyModalCartId] = useState<string | null>(null);
  const [copyModalName, setCopyModalName] = useState('');
  const [copyModalDefaultName, setCopyModalDefaultName] = useState<string | null>(null);

  const confirmCopyWithName = async () => {
    if (!copyModalCartId) return;
    try {
      const trimmed = copyModalName?.trim();
      let nameToUse: string | undefined = undefined;
      if (trimmed && trimmed.length > 0) {
        nameToUse = trimmed;
      } else if (copyModalDefaultName) {
        nameToUse = `${copyModalDefaultName} (copy)`;
      } else {
        nameToUse = 'Copied Cart (copy)';
      }
      await copyCartFromUser(copyModalCartId, nameToUse);
      setCopyModalVisible(false);
      setCopyModalCartId(null);
      setCopyModalName('');
      Alert.alert('Cart copied', `Copied cart to your account.`);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to copy cart');
    }
  };

  const handlePreviewCart = async (cartId: string, cartName?: string) => {
    setPreviewLoading(true);
    setPreviewVisible(true);
    setPreviewCartName(cartName ?? null);
    try {
      const items = await db.getCartItems(cartId);
      // attach an editable name field to each item so user can change name before importing
      const mapped = (items || []).map((it: any) => ({ ...it, editedName: it.name }));
      setPreviewItems(mapped);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to load cart items');
      setPreviewItems([]);
    } finally {
      setPreviewLoading(false);
    }
  };

  const [addLoading, setAddLoading] = useState(false);

  const handleAddAll = async () => {
    if (previewItems.length === 0) {
      Alert.alert('Nothing to add');
      return;
    }
    setAddLoading(true);
    try {
      // Choose first existing cart or create a new one
      let targetCartId = carts && carts.length > 0 ? carts[0].id : null;
      if (!targetCartId) {
        const name = previewCartName ? `${previewCartName} (import)` : 'Imported Cart';
        targetCartId = await createCart(name);
      }

      for (const it of previewItems) {
        // use editedName when available
        const nameToUse = it.editedName ?? it.name;
        // addItem(cartId, name, quantity = 1, price?)
        await addItem(targetCartId as string, nameToUse, it.quantity ?? 1, it.price ?? null);
      }
      await refreshCarts();
      setPreviewVisible(false);
      Alert.alert('Added', `Added ${previewItems.length} items to your cart.`);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to add items');
    } finally {
      setAddLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Friend's username"
          value={username}
          onChangeText={setUsername}
        />
        <TouchableOpacity style={styles.addButton} onPress={handleAdd} disabled={loadingAdd}>
          <Text style={styles.addButtonText}>{loadingAdd ? 'Adding...' : 'Add'}</Text>
        </TouchableOpacity>
      </View>

      {incomingRequests.length > 0 && (
        <View style={{ paddingHorizontal: 16, marginBottom: 8 }}>
          <Text style={{ fontWeight: '700', marginBottom: 8 }}>Incoming Friend Requests</Text>
          {incomingRequests.map((r) => (
            <View key={r.id} style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8 }}>
              <Text style={{ fontWeight: '600' }}>{r.requesterUsername}</Text>
              <View style={{ flexDirection: 'row', marginTop: 8 }}>
                <TouchableOpacity style={[styles.addButton, { marginRight: 8 }]} onPress={async () => { try { await acceptRequest(r.id); Alert.alert('Friend added'); await refreshFriends(); } catch (e: any) { Alert.alert('Error', e.message || 'Failed to accept'); } }}>
                  <Text style={styles.addButtonText}>Accept</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.copyButton, { backgroundColor: '#FF3B30' }]} onPress={async () => { try { await rejectRequest(r.id); Alert.alert('Request rejected'); } catch (e: any) { Alert.alert('Error', e.message || 'Failed to reject'); } }}>
                  <Text style={styles.copyButtonText}>Reject</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
        </View>
      )}

      {friends.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyText}>No friends yet</Text>
          <Text style={styles.emptySub}>Add friends by their username to copy carts</Text>
        </View>
      ) : (
        <FlatList
          data={friends}
          keyExtractor={(f) => f.id}
          renderItem={({ item }) => (
              <View style={styles.friendCard}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                  <View>
                    <Modal visible={previewVisible} animationType="slide" onRequestClose={() => setPreviewVisible(false)}>
                      <SafeAreaView style={{ flex: 1, backgroundColor: '#f5f5f5' }}>
                        <View style={{ flex: 1, padding: 16 }}>
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <Text style={{ fontSize: 18, fontWeight: '700' }}>{previewCartName ?? 'Cart preview'}</Text>
                            <View style={styles.modalHeader}>
                              <TouchableOpacity hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} onPress={() => setPreviewVisible(false)} style={[styles.modalButton, { backgroundColor: 'transparent', borderWidth: 0 }]}> 
                                <Text style={[styles.modalButtonText, { color: '#007AFF' }]}>Back</Text>
                              </TouchableOpacity>
                              <TouchableOpacity hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} onPress={handleAddAll} disabled={addLoading} style={[styles.modalButton, { backgroundColor: '#007AFF' }]}> 
                                <Text style={[styles.modalButtonText, { color: '#fff' }]}>{addLoading ? 'Adding...' : 'Add all'}</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        {previewLoading ? (
                          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                            <ActivityIndicator size="large" />
                          </View>
                        ) : previewItems.length === 0 ? (
                          <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
                            <Text style={{ color: '#666' }}>No items in this cart</Text>
                          </View>
                        ) : (
                          <FlatList
                            data={previewItems}
                            keyExtractor={(it) => it.id}
                            renderItem={({ item }) => (
                              <View style={{ backgroundColor: '#fff', padding: 12, borderRadius: 8, marginBottom: 8 }}>
                                <TextInput
                                  style={styles.previewItemNameInput}
                                  value={item.editedName}
                                  onChangeText={(t) => {
                                    setPreviewItems((prev) => prev.map((p) => (p.id === item.id ? { ...p, editedName: t } : p)));
                                  }}
                                  placeholder="Item name"
                                />
                                <Text style={{ color: '#666', marginTop: 6 }}>Qty: {item.quantity} {item.price != null && ` • ${item.price.toFixed(2)}€`}</Text>
                                <Text style={{ color: item.purchased === 1 ? '#34C759' : '#FF9F0A' }}>{item.purchased === 1 ? 'Purchased' : 'Not purchased'}</Text>
                              </View>
                            )}
                          />
                        )}
                        </View>
                      </SafeAreaView>
                    </Modal>
                    <Modal visible={copyModalVisible} animationType="fade" transparent onRequestClose={() => setCopyModalVisible(false)}>
                      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: 'rgba(0,0,0,0.4)' }}>
                        <View style={{ width: '90%', backgroundColor: '#fff', borderRadius: 12, padding: 16 }}>
                          <Text style={{ fontSize: 16, fontWeight: '700', marginBottom: 8 }}>Copy cart</Text>
                          <Text style={{ color: '#666', marginBottom: 8 }}>Rename the copied cart (optional)</Text>
                          <TextInput value={copyModalName} onChangeText={setCopyModalName} placeholder={copyModalDefaultName ?? 'Copied Cart'} style={styles.copyModalInput} />
                          <View style={{ flexDirection: 'row', justifyContent: 'flex-end', marginTop: 12 }}>
                            <TouchableOpacity onPress={() => { setCopyModalVisible(false); setCopyModalCartId(null); setCopyModalName(''); }} style={[styles.modalButton, { marginRight: 8, backgroundColor: 'transparent', borderWidth: 0 }]}>
                              <Text style={[styles.modalButtonText, { color: '#007AFF' }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity onPress={confirmCopyWithName} style={[styles.modalButton, { backgroundColor: '#007AFF' }]}>
                              <Text style={[styles.modalButtonText, { color: '#fff' }]}>Copy</Text>
                            </TouchableOpacity>
                          </View>
                        </View>
                      </View>
                    </Modal>
                    <Text style={styles.friendName}>{item.friendUsername}</Text>
                    <Text style={styles.friendMeta}>Added: {new Date(item.createdAt).toLocaleString()}</Text>
                  </View>
                  <TouchableOpacity hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} style={[styles.copyButton, { backgroundColor: '#FF3B30' }]} onPress={async () => { try { await removeFriend(item.friendId); await refreshFriends(); Alert.alert('Friend removed'); } catch (e: any) { Alert.alert('Error', e.message || 'Failed to remove friend'); } }}>
                    <Text style={styles.copyButtonText}>Remove</Text>
                  </TouchableOpacity>
                </View>
                <View style={styles.cartsList}>
                  {(friendCarts[item.friendId] || []).map((c) => (
                    <View key={c.id} style={styles.cartRow}>
                      <Text style={styles.cartName}>{c.name}</Text>
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <TouchableOpacity hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} style={[styles.addButton, { paddingHorizontal: 10 }]} onPress={() => handlePreviewCart(c.id, c.name)}>
                          <Text style={styles.addButtonText}>Preview</Text>
                        </TouchableOpacity>
                        <TouchableOpacity hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }} style={styles.copyButton} onPress={() => handleCopyCart(c.id, c.name)}>
                          <Text style={styles.copyButtonText}>Copy</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          contentContainerStyle={{ padding: 16 }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f5f5f5' },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  addRow: { flexDirection: 'row', padding: 16 },
  input: { flex: 1, borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 12, backgroundColor: '#fff' },
  addButton: { marginLeft: 8, backgroundColor: '#007AFF', paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center', borderRadius: 8, minHeight: 44 },
  addButtonText: { color: '#fff', fontWeight: '600' },
  empty: { padding: 24, alignItems: 'center' },
  emptyText: { fontSize: 18, fontWeight: '600', color: '#666' },
  emptySub: { color: '#999', marginTop: 8 },
  friendCard: { backgroundColor: '#fff', padding: 12, borderRadius: 10, marginBottom: 12 },
  friendName: { fontSize: 18, fontWeight: '700' },
  friendMeta: { color: '#888', marginBottom: 8 },
  cartsList: { marginTop: 4 },
  cartRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  cartName: { fontSize: 16 },
  copyButton: { backgroundColor: '#34C759', paddingHorizontal: 12, paddingVertical: 10, borderRadius: 8, minHeight: 44, justifyContent: 'center' },
  copyButtonText: { color: '#fff', fontWeight: '600' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  modalButton: { paddingHorizontal: 12, paddingVertical: 8, borderRadius: 20, minHeight: 40, justifyContent: 'center', alignItems: 'center' },
  modalButtonText: { fontWeight: '600', fontSize: 14 },
  previewItemNameInput: { fontSize: 16, fontWeight: '700', padding: 6, borderRadius: 6, backgroundColor: '#fff' },
  copyModalInput: { borderWidth: 1, borderColor: '#ddd', borderRadius: 8, padding: 10, backgroundColor: '#fff' },
});
