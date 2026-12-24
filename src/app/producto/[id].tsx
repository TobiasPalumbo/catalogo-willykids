import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Foto } from '@/components/Foto';
import { Aviso, Boton, s } from '@/components/ui';
import { SinProducto } from '@/components/SinProducto';
import { mensajeDe, useEstado } from '@/lib/estado';
import { fecha } from '@/lib/fechas';
import { CUOTAS, pesos, totalGoCuotas, valorCuota } from '@/lib/precios';

export default function DetalleProducto() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { productos, editar } = useEstado();
  const { bottom } = useSafeAreaInsets();
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');
  const p = productos.find((x) => x.id === id);
  if (!p) return <SinProducto />;
  const total = totalGoCuotas(p.precio);

  async function guardar(cambios: { disponible?: boolean }) {
    setOcupado(true);
    setError('');
    try {
      await editar(id, cambios);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <ScrollView contentContainerStyle={[s.pantalla, { paddingBottom: bottom + 24 }]}>
      <Foto url={p.imagen_url} ancho="100%" alto={260} icono={64} />
      <View style={{ gap: 4 }}>
        <Text style={s.titulo}>{p.nombre}</Text>
        <Text style={s.suave}>{p.categoria} · Cargado el {fecha(p.fecha_carga)}{p.disponible ? '' : ' · Sin stock'}</Text>
      </View>
      {p.sync_estado !== 'ok' && (
        <>
          <Aviso tipo={p.sync_estado === 'error' ? 'error' : 'aviso'}>
            {p.sync_estado === 'error' ? `El cambio no llegó al catálogo de WhatsApp. ${p.sync_error ?? ''}` : 'WhatsApp todavía está procesando el último cambio.'}
          </Aviso>
          <Boton titulo="Reenviar a WhatsApp" tipo="borde" onPress={() => guardar({})} ocupado={ocupado} />
        </>
      )}
      {!!error && <Aviso tipo="error">{error}</Aviso>}
      <View style={[s.tarjeta, { gap: 10 }]}>
        <View style={s.entre}>
          <Text style={[s.texto, { flex: 1 }]}>Efectivo o transferencia</Text>
          <Text style={s.titulo}>{pesos(p.precio)}</Text>
        </View>
        <View style={s.entre}>
          <Text style={[s.texto, { flex: 1 }]}>Go Cuotas</Text>
          <Text style={s.titulo}>{pesos(total)}</Text>
        </View>
        {CUOTAS.map((n) => (
          <View key={n} style={s.entre}>
            <Text style={s.suave}>{n} pagos de</Text>
            <Text style={s.subtitulo}>{pesos(valorCuota(total, n))}</Text>
          </View>
        ))}
      </View>
      {!!p.descripcion && <Text style={s.texto}>{p.descripcion}</Text>}
      <Boton titulo="Registrar venta" onPress={() => router.push(`/vender/${p.id}`)} />
      <Boton titulo="Editar producto" tipo="borde" onPress={() => router.push(`/editar/${p.id}`)} />
      <Boton titulo={p.disponible ? 'Marcar sin stock' : 'Volver a poner en stock'} tipo="borde" ocupado={ocupado} onPress={() => guardar({ disponible: !p.disponible })} />
    </ScrollView>
  );
}
