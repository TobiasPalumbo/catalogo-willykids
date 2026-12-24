import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, Text, TextInput, useWindowDimensions, View } from 'react-native';

import { Foto } from '@/components/Foto';
import { Aviso, C, Chip, s } from '@/components/ui';
import { esDemo, useEstado } from '@/lib/estado';
import { filtrarYOrdenar, type Orden, ORDENES } from '@/lib/lista';
import { pesos, totalGoCuotas } from '@/lib/precios';

const ancho = { width: '100%', maxWidth: 1200, alignSelf: 'center' } as const;

export default function Productos() {
  const { productos, cargando, error } = useEstado();
  const { width } = useWindowDimensions();
  const columnas = width >= 1000 ? 3 : width >= 660 ? 2 : 1;
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState<string | null>(null);
  const [orden, setOrden] = useState<Orden>('nuevos');

  const categorias = useMemo(() => [...new Set(productos.map((p) => p.categoria))].sort(), [productos]);
  // Si la categoría elegida dejó de existir, se muestran todas.
  const elegida = categoria && categorias.includes(categoria) ? categoria : null;
  const lista = useMemo(() => filtrarYOrdenar(productos, busqueda, elegida, orden), [productos, busqueda, elegida, orden]);

  return (
    <View style={{ flex: 1 }}>
      <View style={[ancho, { padding: 12, gap: 10 }]}>
        {esDemo && <Aviso>Modo demo: productos de ejemplo, sin conexión con WhatsApp.</Aviso>}
        {!!error && <Aviso tipo="error">{error}</Aviso>}
        <TextInput accessibilityLabel="Buscar" placeholder="Buscar producto" placeholderTextColor={C.suave} value={busqueda} onChangeText={setBusqueda} style={s.campo} />
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
          <Chip titulo="Todos" activo={!elegida} onPress={() => setCategoria(null)} />
          {categorias.map((c) => <Chip key={c} titulo={c} activo={c === elegida} onPress={() => setCategoria(c)} />)}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={[s.fila]}>
          <Text style={s.suave}>Ordenar:</Text>
          {(Object.keys(ORDENES) as Orden[]).map((o) => <Chip key={o} titulo={ORDENES[o]} activo={o === orden} onPress={() => setOrden(o)} />)}
        </ScrollView>
      </View>
      <FlatList
        data={lista} keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled" contentContainerStyle={[ancho, { paddingHorizontal: 12, paddingBottom: 24, gap: 10 }]}
        key={columnas} numColumns={columnas} columnWrapperStyle={columnas > 1 ? { gap: 10 } : undefined}
        ListEmptyComponent={<Text style={[s.suave, { textAlign: 'center', padding: 32 }]}>{cargando ? 'Cargando productos…' : 'No hay productos para mostrar.'}</Text>}
        renderItem={({ item: p }) => (
          <Pressable accessibilityRole="button" onPress={() => router.push(`/producto/${p.id}`)} style={({ pressed }) => [s.tarjeta, s.fila, { gap: 12, flex: 1, maxWidth: `${100 / columnas}%` }, pressed && { opacity: 0.7 }]}>
            <Foto url={p.imagen_url} ancho={84} alto={84} icono={30} />
            <View style={{ flex: 1, gap: 3 }}>
              <Text numberOfLines={2} style={s.subtitulo}>{p.nombre}</Text>
              <Text style={s.suave}>{p.categoria}{p.disponible ? '' : ' · Sin stock'}</Text>
              <Text style={[s.texto, { fontWeight: '700' }]}>{pesos(p.precio)}</Text>
              <Text style={s.suave}>Go Cuotas: {pesos(totalGoCuotas(p.precio))}</Text>
              {p.sync_estado !== 'ok' && (
                <Text style={[s.suave, { color: p.sync_estado === 'error' ? C.error : C.aviso }]}>
                  {p.sync_estado === 'error' ? 'No se actualizó en WhatsApp' : 'Actualizando en WhatsApp…'}
                </Text>
              )}
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}
