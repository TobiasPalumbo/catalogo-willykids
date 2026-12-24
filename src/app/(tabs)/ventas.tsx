import { useState } from 'react';
import { FlatList, Text, View } from 'react-native';

import { Aviso, Boton, C, s } from '@/components/ui';
import { mensajeDe, useEstado } from '@/lib/estado';
import { fechaHora } from '@/lib/fechas';
import { pesos, valorCuota } from '@/lib/precios';

export default function Ventas() {
  const { ventas, anular, perfil, salir } = useEstado();
  const [confirmar, setConfirmar] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [error, setError] = useState('');

  async function anularVenta(id: string) {
    setOcupado(true);
    setError('');
    try {
      await anular(id);
      setConfirmar(null);
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      setOcupado(false);
    }
  }

  return (
    <FlatList
      data={ventas} keyExtractor={(v) => v.id} extraData={[confirmar, ocupado]}
      contentContainerStyle={{ padding: 12, gap: 10, width: '100%', maxWidth: 760, alignSelf: 'center' }}
      ListHeaderComponent={error ? <Aviso tipo="error">{error}</Aviso> : undefined}
      ListEmptyComponent={<Text style={[s.suave, { textAlign: 'center', padding: 32 }]}>Todavía no hay ventas registradas.</Text>}
      ListFooterComponent={
        <View style={{ gap: 8, paddingTop: 16 }}>
          <Text style={[s.suave, { textAlign: 'center' }]}>Usuario: {perfil?.nombre ?? '—'}</Text>
          <Boton titulo="Cerrar sesión" tipo="borde" onPress={salir} />
        </View>
      }
      renderItem={({ item: v }) => (
        <View style={[s.tarjeta, { gap: 4 }]}>
          <View style={s.entre}>
            <Text style={[s.subtitulo, { flex: 1 }, !!v.anulada_at && { textDecorationLine: 'line-through', color: C.suave }]}>{v.producto_nombre}</Text>
            <Text style={s.subtitulo}>{pesos(v.total)}</Text>
          </View>
          <Text style={s.texto}>Cliente: {v.cliente}</Text>
          <Text style={s.suave}>Vendió {v.vendedor_nombre} · {fechaHora(v.vendido_at)}</Text>
          <Text style={s.suave}>
            {v.forma_pago === 'contado' ? 'Efectivo o transferencia' : `Go Cuotas: ${v.cuotas} pagos de ${pesos(valorCuota(v.total, v.cuotas))}`}
          </Text>
          {v.anulada_at ? <Text style={[s.suave, { color: C.error }]}>Anulada por {v.anulada_por} · {fechaHora(v.anulada_at)}</Text>
            : confirmar === v.id ? (
              <View style={[s.fila, { flexWrap: 'wrap', paddingTop: 6 }]}>
                <Boton titulo="Sí, anular" onPress={() => anularVenta(v.id)} ocupado={ocupado} />
                <Boton titulo="No" tipo="borde" onPress={() => setConfirmar(null)} />
              </View>
            ) : <Text accessibilityRole="button" onPress={() => setConfirmar(v.id)} style={{ color: C.primario, paddingVertical: 10, fontSize: 15 }}>Anular venta</Text>}
        </View>
      )}
    />
  );
}
