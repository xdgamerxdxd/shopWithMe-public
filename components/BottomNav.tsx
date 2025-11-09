import { Ionicons } from '@expo/vector-icons';
import { useRouter, useSegments } from 'expo-router';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

export default function BottomNav() {
  const router = useRouter();
  const segments = useSegments();

  // Determine active tab from first segment
  const active = segments[0] ?? '';

  const tabs = [
    { key: '', label: 'Carts', icon: 'cart', path: '/' as const },
    { key: 'items', label: 'Items', icon: 'list', path: '/items' as const },
    { key: 'friends', label: 'Friends', icon: 'people', path: '/friends' as const },
  ];

  return (
    <View style={styles.container}>
      {tabs.map((t) => {
        const isActive = active === t.key;
        return (
          <TouchableOpacity
            key={t.key}
            style={styles.button}
            onPress={() => {
              if (!isActive) {
                router.push(t.path);
              }
            }}
            activeOpacity={0.7}
            accessibilityState={isActive ? { selected: true } : {}}
            disabled={isActive}
          >
            <Ionicons name={t.icon as any} size={22} color={isActive ? '#007AFF' : '#999'} />
            <Text style={[styles.text, isActive && styles.activeText]}>{t.label}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: 64,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    borderTopWidth: 1,
    borderTopColor: '#eee',
    backgroundColor: '#fff',
  },
  button: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  text: {
    color: '#007AFF',
    fontWeight: '600',
  },
  activeText: {
    color: '#007AFF',
  },
});
