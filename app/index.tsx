import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Modal,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../contexts/AuthContext';
import { useCart } from '../contexts/CartContext';
import { Cart } from '../types/cart';

export default function CartsScreen() {
  const router = useRouter();
  const { carts, loading, createCart, deleteCart } = useCart();
  const { renameCart } = useCart();
  const { user, logout } = useAuth();
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCartName, setNewCartName] = useState('');
  const [renameModalVisible, setRenameModalVisible] = useState(false);
  const [renameTargetCart, setRenameTargetCart] = useState<Cart | null>(null);
  const [renameValue, setRenameValue] = useState('');

  const handleCreateCart = async () => {
    if (!newCartName.trim()) {
      Alert.alert('Error', 'Please enter a cart name');
      return;
    }

    try {
      const cartId = await createCart(newCartName.trim());
      setNewCartName('');
      setShowCreateForm(false);
      router.push(`/cart/${cartId}`);
    } catch {
      Alert.alert('Error', 'Failed to create cart');
    }
  };

  const handleDeleteCart = (cart: Cart) => {
    Alert.alert(
      'Delete Cart',
      `Are you sure you want to delete "${cart.name}"?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteCart(cart.id);
            } catch {
              Alert.alert('Error', 'Failed to delete cart');
            }
          },
        },
      ]
    );
  };

  const renderCartItem = ({ item }: { item: Cart }) => (
    <TouchableOpacity
      style={styles.cartCard}
      onPress={() => router.push(`/cart/${item.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.cartContent}>
        <Text style={styles.cartName}>{item.name}</Text>
        <Text style={styles.cartDate}>
          Updated: {new Date(item.updatedAt).toLocaleDateString()}
        </Text>
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TouchableOpacity style={styles.renameButton} onPress={() => { setRenameTargetCart(item); setRenameValue(item.name); setRenameModalVisible(true); }}>
          <Text style={styles.renameButtonText}>✎</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.deleteButton}
          onPress={() => handleDeleteCart(item)}
        >
          <Text style={styles.deleteButtonText}>×</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  const handleLogout = () => {
    Alert.alert(
      'Logout',
      'Are you sure you want to logout?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Logout',
          style: 'destructive',
          onPress: async () => {
            try {
              await logout();
            } catch {
              Alert.alert('Error', 'Failed to logout');
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View>
          <Text style={styles.title}>Shopping Carts</Text>
          {user && (
            <Text style={styles.userText}>Hello, {user.username}</Text>
          )}
        </View>
        <View style={styles.headerButtons}>
          <TouchableOpacity
            style={styles.addButton}
            onPress={() => setShowCreateForm(!showCreateForm)}
          >
            <Text style={styles.addButtonText}>
              {showCreateForm ? 'Cancel' : '+ New Cart'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
      {user && (
        <View style={styles.userBar}>
          <Text style={styles.userBarText}>Logged in as {user.username}</Text>
          <TouchableOpacity onPress={handleLogout}>
            <Text style={styles.logoutText}>Logout</Text>
          </TouchableOpacity>
        </View>
      )}

      {showCreateForm && (
        <View style={styles.createForm}>
          <TextInput
            style={styles.input}
            placeholder="Enter cart name"
            value={newCartName}
            onChangeText={setNewCartName}
            autoFocus
            onSubmitEditing={handleCreateCart}
          />
          <TouchableOpacity
            style={styles.createButton}
            onPress={handleCreateCart}
          >
            <Text style={styles.createButtonText}>Create</Text>
          </TouchableOpacity>
        </View>
      )}

      {carts.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No carts yet</Text>
          <Text style={styles.emptySubtext}>
            Create your first shopping cart to get started!
          </Text>
        </View>
      ) : (
        <FlatList
          data={carts}
          renderItem={renderCartItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
        />
      )}
      <Modal visible={renameModalVisible} animationType="fade" transparent onRequestClose={() => setRenameModalVisible(false)}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={styles.renameModalBox}>
            <Text style={{ fontWeight: '700', fontSize: 16, marginBottom: 8 }}>Rename cart</Text>
            <TextInput style={styles.input} value={renameValue} onChangeText={setRenameValue} placeholder="New cart name" />
            <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
              <TouchableOpacity onPress={() => setRenameModalVisible(false)} style={[styles.addButton, { backgroundColor: 'transparent', borderWidth: 0 }]}>
                <Text style={[styles.addButtonText, { color: '#007AFF' }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity onPress={async () => {
                if (!renameTargetCart) return;
                try {
                  await renameCart(renameTargetCart.id, renameValue.trim() || renameTargetCart.name);
                  setRenameModalVisible(false);
                } catch {
                  Alert.alert('Error', 'Failed to rename cart');
                }
              }} style={styles.addButton}>
                <Text style={styles.addButtonText}>Rename</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f5f5f5',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  headerButtons: {
    flexDirection: 'row',
    gap: 8,
    alignItems: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
  },
  userText: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  userBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 8,
    backgroundColor: '#e8f4f8',
    borderBottomWidth: 1,
    borderBottomColor: '#d0e8f0',
  },
  userBarText: {
    fontSize: 14,
    color: '#666',
  },
  logoutText: {
    fontSize: 14,
    color: '#FF3B30',
    fontWeight: '600',
  },
  navButtonSmall: {
    backgroundColor: '#34C759',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  },
  navButtonSmallText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 14,
  },
  addButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  addButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  createForm: {
    backgroundColor: '#fff',
    marginHorizontal: 20,
    marginBottom: 20,
    padding: 16,
    borderRadius: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  input: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    marginBottom: 12,
  },
  createButton: {
    backgroundColor: '#007AFF',
    padding: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  createButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  cartCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  cartContent: {
    flex: 1,
  },
  cartName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  cartDate: {
    fontSize: 14,
    color: '#666',
  },
  deleteButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 12,
  },
  deleteButtonText: {
    color: '#fff',
    fontSize: 24,
    fontWeight: 'bold',
    lineHeight: 24,
  },
  renameButton: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFD60A', justifyContent: 'center', alignItems: 'center', marginRight: 8 },
  renameButtonText: { color: '#333', fontSize: 16, fontWeight: '700' },
  renameModalBox: { width: '90%', backgroundColor: '#fff', padding: 16, borderRadius: 12 },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 40,
  },
  emptyText: {
    fontSize: 24,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  emptySubtext: {
    fontSize: 16,
    color: '#999',
    textAlign: 'center',
  },
});