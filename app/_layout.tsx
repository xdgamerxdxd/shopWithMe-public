import { Stack } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import BottomNav from '../components/BottomNav';
import { AuthProvider, useAuth } from '../contexts/AuthContext';
import { CartProvider } from '../contexts/CartContext';
import { FriendsProvider } from '../contexts/FriendsContext';
import LoginScreen from './login';

function AppContent() {
  const { isAuthenticated, loading } = useAuth();

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <LoginScreen />;
  }

  return (
    <FriendsProvider>
      <CartProvider>
      <View style={{ flex: 1 }}>
        <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: '#fff',
          },
          headerTintColor: '#333',
          headerTitleStyle: {
            fontWeight: 'bold',
          },
        }}
      >
        <Stack.Screen
          name="index"
          options={{
            title: 'My Shopping Carts',
            headerBackVisible: false,
          }}
        />
        <Stack.Screen
          name="cart/[id]"
          options={{
            title: 'Cart Details',
            headerBackTitle: 'Back',
          }}
        />
        <Stack.Screen
          name="items"
          options={{
            title: 'Items Library',
            headerBackTitle: 'Back',
            headerBackVisible: false,
          }}
        />
        <Stack.Screen
          name="friends"
          options={{
            title: 'Friends',
            headerBackTitle: 'Back',
            headerBackVisible: false,
          }}
        />
        <Stack.Screen
          name="login"
          options={{
            headerShown: false,
          }}
        />
      </Stack>
        <BottomNav />
      </View>
      </CartProvider>
    </FriendsProvider>
  );
}

export default function Layout() {
  return (
    <AuthProvider>
      <AppContent />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#f5f5f5',
  },
});
