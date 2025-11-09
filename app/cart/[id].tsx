import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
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
import { useCart } from '../../contexts/CartContext';
import { CartItem, Item } from '../../types/cart';

export default function CartDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { carts, cartItems, items: libraryItems, loading, addItem, removeItem, updateItemQuantity, refreshCartItems, toggleItemPurchased } =
    useCart();
  const [showAddForm, setShowAddForm] = useState(false);
  const [showItemPicker, setShowItemPicker] = useState(false);
  const [newItemName, setNewItemName] = useState('');
  const [newItemQuantity, setNewItemQuantity] = useState('1');
  const [newItemPrice, setNewItemPrice] = useState('');
  const [items, setItems] = useState<CartItem[]>([]);
  const [cart, setCart] = useState(carts.find((c) => c.id === id));

  useEffect(() => {
    if (id) {
      refreshCartItems(id);
      const foundCart = carts.find((c) => c.id === id);
      setCart(foundCart);
    }
  }, [id, carts, refreshCartItems]);

  useEffect(() => {
    if (id && cartItems[id]) {
      // Sort items: non-purchased first, then purchased
      const sortedItems = [...cartItems[id]].sort((a, b) => {
        // Non-purchased (0) items come before purchased (1) items
        if (a.purchased !== b.purchased) {
          return a.purchased - b.purchased;
        }
        // Within same purchased status, sort by creation date (newest first)
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      });
      setItems(sortedItems);
    } else {
      setItems([]);
    }
  }, [id, cartItems]);

  const handleAddItem = async () => {
    if (!newItemName.trim()) {
      Alert.alert('Error', 'Please enter an item name');
      return;
    }

    const quantity = parseInt(newItemQuantity, 10);
    if (isNaN(quantity) || quantity < 1) {
      Alert.alert('Error', 'Please enter a valid quantity');
      return;
    }

    const price = newItemPrice.trim() ? parseFloat(newItemPrice) : null;
    if (newItemPrice.trim() && (isNaN(price!) || price! < 0)) {
      Alert.alert('Error', 'Please enter a valid price');
      return;
    }

    if (!id) return;

    try {
      await addItem(id, newItemName.trim(), quantity, price);
      setNewItemName('');
      setNewItemQuantity('1');
      setNewItemPrice('');
      setShowAddForm(false);
    } catch (error) {
      Alert.alert('Error', 'Failed to add item');
    }
  };

  const handleRemoveItem = (item: CartItem) => {
    Alert.alert(
      'Remove Item',
      `Remove "${item.name}" from cart?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              await removeItem(item.id);
            } catch (error) {
              Alert.alert('Error', 'Failed to remove item');
            }
          },
        },
      ]
    );
  };

  const handleQuantityChange = async (item: CartItem, delta: number) => {
    const newQuantity = item.quantity + delta;
    if (newQuantity < 1) {
      handleRemoveItem(item);
      return;
    }
    try {
      await updateItemQuantity(item.id, newQuantity);
    } catch (error) {
      Alert.alert('Error', 'Failed to update quantity');
    }
  };

  const handleTogglePurchased = async (item: CartItem) => {
    try {
      await toggleItemPurchased(item.id, item.purchased === 0);
    } catch (error) {
      Alert.alert('Error', 'Failed to update purchased status');
    }
  };

  const handleSelectLibraryItem = (libraryItem: Item) => {
    setNewItemName(libraryItem.name);
    if (libraryItem.price != null) {
      setNewItemPrice(libraryItem.price.toString());
    } else {
      setNewItemPrice('');
    }
    setShowItemPicker(false);
    setShowAddForm(true);
  };

  const renderItem = ({ item }: { item: CartItem }) => {
    const isPurchased = item.purchased === 1;
    return (
      <View style={[styles.itemCard, isPurchased && styles.itemCardPurchased]}>
        <View style={styles.itemContent}>
          <Text style={[styles.itemName, isPurchased && styles.itemNamePurchased]}>
            {item.name}
          </Text>
          {item.price != null && (
            <Text style={styles.itemPrice}>
              {(item.price * item.quantity).toFixed(2)}€
              {item.quantity > 1 && ` (${item.price.toFixed(2)}€ each)`}
            </Text>
          )}
        </View>
        <View style={styles.itemControls}>
          <TouchableOpacity
            style={[styles.purchasedButton, isPurchased && styles.purchasedButtonActive]}
            onPress={() => handleTogglePurchased(item)}
          >
            <Text style={[styles.purchasedButtonText, isPurchased && styles.purchasedButtonTextActive]}>
              ✓
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() => handleQuantityChange(item, -1)}
          >
            <Text style={styles.quantityButtonText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.quantityText}>{item.quantity}</Text>
          <TouchableOpacity
            style={styles.quantityButton}
            onPress={() => handleQuantityChange(item, 1)}
          >
            <Text style={styles.quantityButtonText}>+</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.removeButton}
            onPress={() => handleRemoveItem(item)}
          >
            <Text style={styles.removeButtonText}>×</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!cart) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>Cart not found</Text>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const totalItems = items.reduce((sum, item) => sum + item.quantity, 0);
  const totalPrice = items.reduce((sum, item) => {
    const itemPrice = item.price ?? 0;
    return sum + itemPrice * item.quantity;
  }, 0);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerContent}>
          <Text style={styles.cartTitle}>{cart.name}</Text>
          <Text style={styles.cartSubtitle}>
            {totalItems} {totalItems === 1 ? 'item' : 'items'}
          </Text>
          {totalPrice > 0 && (
            <Text style={styles.totalPrice}>
              Total: {totalPrice.toFixed(2)}€
            </Text>
          )}
        </View>
        <TouchableOpacity
          style={styles.addButton}
          onPress={() => setShowAddForm(!showAddForm)}
        >
          <Text style={styles.addButtonText}>
            {showAddForm ? 'Cancel' : '+ Add Item'}
          </Text>
        </TouchableOpacity>
      </View>

      {showAddForm && (
        <View style={styles.addForm}>
          <View style={styles.itemNameRow}>
            <TextInput
              style={[styles.input, styles.itemNameInput]}
              placeholder="Item name"
              value={newItemName}
              onChangeText={setNewItemName}
              autoFocus
            />
            {libraryItems.length > 0 && (
              <TouchableOpacity
                style={styles.selectItemButton}
                onPress={() => setShowItemPicker(true)}
              >
                <Text style={styles.selectItemButtonText}>📋</Text>
              </TouchableOpacity>
            )}
          </View>
          <View style={styles.quantityRow}>
            <Text style={styles.quantityLabel}>Quantity:</Text>
            <TextInput
              style={styles.quantityInput}
              placeholder="1"
              value={newItemQuantity}
              onChangeText={setNewItemQuantity}
              keyboardType="numeric"
            />
          </View>
          <View style={styles.priceRow}>
            <Text style={styles.priceLabel}>Price (optional):</Text>
            <TextInput
              style={styles.priceInput}
              placeholder="0.00"
              value={newItemPrice}
              onChangeText={setNewItemPrice}
              keyboardType="decimal-pad"
            />
          </View>
          <TouchableOpacity style={styles.createButton} onPress={handleAddItem}>
            <Text style={styles.createButtonText}>Add to Cart</Text>
          </TouchableOpacity>
        </View>
      )}

      {items.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyText}>No items in this cart</Text>
          <Text style={styles.emptySubtext}>
            Tap "+ Add Item" to start adding items!
          </Text>
        </View>
      ) : (
        <FlatList
          data={items}
          renderItem={renderItem}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
        />
      )}

      <Modal
        visible={showItemPicker}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowItemPicker(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Select from Library</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setShowItemPicker(false)}
              >
                <Text style={styles.modalCloseButtonText}>×</Text>
              </TouchableOpacity>
            </View>
            {libraryItems.length === 0 ? (
              <View style={styles.modalEmptyContainer}>
                <Text style={styles.modalEmptyText}>No items in library</Text>
                <Text style={styles.modalEmptySubtext}>
                  Add items to your library first
                </Text>
              </View>
            ) : (
              <FlatList
                data={libraryItems}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.libraryItemCard}
                    onPress={() => handleSelectLibraryItem(item)}
                  >
                    <View style={styles.libraryItemContent}>
                      <Text style={styles.libraryItemName}>{item.name}</Text>
                      {item.price != null && (
                        <Text style={styles.libraryItemPrice}>
                          ${item.price.toFixed(2)}
                        </Text>
                      )}
                    </View>
                    <Text style={styles.selectArrow}>→</Text>
                  </TouchableOpacity>
                )}
                keyExtractor={(item) => item.id}
                contentContainerStyle={styles.modalList}
              />
            )}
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
  headerContent: {
    flex: 1,
  },
  cartTitle: {
    fontSize: 28,
    fontWeight: 'bold',
    color: '#333',
    marginBottom: 4,
  },
  cartSubtitle: {
    fontSize: 16,
    color: '#666',
  },
  totalPrice: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#34C759',
    marginTop: 4,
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
  addForm: {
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
  itemNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  itemNameInput: {
    flex: 1,
    marginBottom: 0,
  },
  selectItemButton: {
    width: 44,
    height: 44,
    borderRadius: 8,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  selectItemButtonText: {
    fontSize: 20,
  },
  quantityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  quantityLabel: {
    fontSize: 16,
    color: '#666',
    marginRight: 12,
  },
  quantityInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    width: 80,
    textAlign: 'center',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  priceLabel: {
    fontSize: 16,
    color: '#666',
    marginRight: 12,
  },
  priceInput: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    width: 100,
    textAlign: 'center',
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
  itemCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  itemCardPurchased: {
    opacity: 0.6,
    backgroundColor: '#f0f0f0',
  },
  itemContent: {
    flex: 1,
  },
  itemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
  },
  itemPrice: {
    fontSize: 14,
    color: '#666',
    marginTop: 4,
  },
  itemNamePurchased: {
    textDecorationLine: 'line-through',
    color: '#999',
  },
  purchasedButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#e0e0e0',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 8,
    borderWidth: 2,
    borderColor: '#ccc',
  },
  purchasedButtonActive: {
    backgroundColor: '#34C759',
    borderColor: '#28A745',
  },
  purchasedButtonText: {
    color: '#999',
    fontSize: 18,
    fontWeight: 'bold',
  },
  purchasedButtonTextActive: {
    color: '#fff',
  },
  itemControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  quantityButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#007AFF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  quantityButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    lineHeight: 20,
  },
  quantityText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    minWidth: 30,
    textAlign: 'center',
  },
  removeButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#FF3B30',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 4,
  },
  removeButtonText: {
    color: '#fff',
    fontSize: 20,
    fontWeight: 'bold',
    lineHeight: 20,
  },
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
  errorText: {
    fontSize: 18,
    color: '#FF3B30',
    marginBottom: 20,
  },
  backButton: {
    backgroundColor: '#007AFF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  backButtonText: {
    color: '#fff',
    fontWeight: '600',
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    backgroundColor: '#fff',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
    paddingBottom: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e0e0e0',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: '#333',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalCloseButtonText: {
    fontSize: 24,
    color: '#666',
    fontWeight: 'bold',
    lineHeight: 24,
  },
  modalList: {
    padding: 20,
  },
  libraryItemCard: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderColor: '#e0e0e0',
  },
  libraryItemContent: {
    flex: 1,
  },
  libraryItemName: {
    fontSize: 18,
    fontWeight: '600',
    color: '#333',
    marginBottom: 4,
  },
  libraryItemPrice: {
    fontSize: 14,
    color: '#666',
  },
  selectArrow: {
    fontSize: 20,
    color: '#007AFF',
    marginLeft: 12,
  },
  modalEmptyContainer: {
    padding: 40,
    alignItems: 'center',
  },
  modalEmptyText: {
    fontSize: 18,
    fontWeight: '600',
    color: '#666',
    marginBottom: 8,
  },
  modalEmptySubtext: {
    fontSize: 14,
    color: '#999',
    textAlign: 'center',
  },
});
