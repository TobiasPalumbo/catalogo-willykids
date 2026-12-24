import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ActivityIndicator, View } from 'react-native';

import { C } from '@/components/ui';
import { ProveedorEstado, useEstado } from '@/lib/estado';

// Entrando directo al link de un producto, "volver" lleva a la lista.
export const unstable_settings = { anchor: '(tabs)' };

function Navegacion() {
  const { usuario } = useEstado();
  if (usuario === undefined) {
    return <View style={{ flex: 1, justifyContent: 'center' }}><ActivityIndicator color={C.primario} /></View>;
  }
  return (
    <Stack screenOptions={{ headerTintColor: C.primario, headerTitleStyle: { color: C.texto }, contentStyle: { backgroundColor: C.fondo } }}>
      <Stack.Protected guard={!!usuario}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Volver' }} />
        <Stack.Screen name="producto/[id]" options={{ title: 'Producto' }} />
        <Stack.Screen name="editar/[id]" options={{ title: 'Editar producto' }} />
        <Stack.Screen name="vender/[id]" options={{ title: 'Registrar venta' }} />
      </Stack.Protected>
      <Stack.Protected guard={!usuario}>
        <Stack.Screen name="login" options={{ headerShown: false }} />
      </Stack.Protected>
    </Stack>
  );
}

export default function Layout() {
  return (
    <ProveedorEstado>
      <StatusBar style="dark" />
      <Navegacion />
    </ProveedorEstado>
  );
}
