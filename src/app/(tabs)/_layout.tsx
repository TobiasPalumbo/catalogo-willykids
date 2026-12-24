import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';

import { Actualizar } from '@/components/Actualizar';
import { C } from '@/components/ui';

export default function LayoutTabs() {
  return (
    <Tabs screenOptions={{ tabBarActiveTintColor: C.primario, headerTitleStyle: { color: C.texto }, tabBarStyle: { height: 66, paddingBottom: 8 }, tabBarLabelStyle: { fontSize: 13, lineHeight: 18 }, headerRight: () => <Actualizar />, sceneStyle: { backgroundColor: C.fondo } }}>
      <Tabs.Screen name="index" options={{ title: 'Productos', tabBarIcon: ({ color, size }) => <Ionicons name="pricetags-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="ventas" options={{ title: 'Ventas', tabBarIcon: ({ color, size }) => <Ionicons name="receipt-outline" color={color as string} size={size} /> }} />
    </Tabs>
  );
}
