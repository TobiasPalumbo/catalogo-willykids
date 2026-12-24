import { ActivityIndicator, Text } from 'react-native';

import { C, s } from './ui';
import { useEstado } from '@/lib/estado';

/** Al entrar por link directo los productos tardan un momento en llegar. */
export function SinProducto() {
  const { cargando, error } = useEstado();
  if (cargando) return <ActivityIndicator color={C.primario} style={{ padding: 32 }} />;
  return <Text style={[s.texto, { padding: 24 }]}>{error ?? 'No se encontró el producto.'}</Text>;
}
