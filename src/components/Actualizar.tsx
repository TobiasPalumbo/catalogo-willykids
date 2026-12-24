import Ionicons from '@expo/vector-icons/Ionicons';
import { ActivityIndicator, Pressable, Text } from 'react-native';

import { C, s } from './ui';
import { useEstado } from '@/lib/estado';

export function Actualizar() {
  const { cargando, refrescar } = useEstado();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Actualizar" disabled={cargando} onPress={refrescar} style={[s.fila, { minHeight: 44, paddingHorizontal: 16 }]}>
      {cargando ? <ActivityIndicator size="small" color={C.primario} /> : <Ionicons name="refresh" size={20} color={C.primario} />}
      <Text style={{ color: C.primario, fontSize: 15 }}>{cargando ? 'Actualizando…' : 'Actualizar'}</Text>
    </Pressable>
  );
}
