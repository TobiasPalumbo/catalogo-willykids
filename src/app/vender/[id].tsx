import { router, useLocalSearchParams } from 'expo-router';
import { useRef, useState } from 'react';
import { Switch, Text, View } from 'react-native';

import { Formulario } from '@/components/Formulario';
import { Aviso, Boton, C, Campo, Chip, s } from '@/components/ui';
import { SinProducto } from '@/components/SinProducto';
import { mensajeDe, useEstado } from '@/lib/estado';
import { CUOTAS, pesos, totalGoCuotas, valorCuota } from '@/lib/precios';

export default function Vender() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { productos, vender, editar, perfil } = useEstado();
  const [cliente, setCliente] = useState('');
  const [cuotas, setCuotas] = useState(1); // 1 = efectivo o transferencia
  const [ultima, setUltima] = useState(false);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [registrada, setRegistrada] = useState(false);
  const enviando = useRef(false); // evita registrar dos veces con un doble toque
  const p = productos.find((x) => x.id === id);
  if (!p) return <SinProducto />;
  const total = cuotas === 1 ? p.precio : totalGoCuotas(p.precio);

  async function confirmar() {
    if (!cliente.trim()) return setError('Escribí el nombre del cliente.');
    if (enviando.current) return;
    enviando.current = true;
    setOcupado(true);
    setError('');
    try {
      await vender({ producto: id, cliente, formaPago: cuotas === 1 ? 'contado' : 'go_cuotas', cuotas });
    } catch (e) {
      setError(mensajeDe(e));
      enviando.current = false;
      setOcupado(false);
      return;
    }
    try {
      if (ultima) await editar(id, { disponible: false });
      router.dismissTo('/ventas');
    } catch (e) {
      // La venta ya quedó guardada: no hay que ofrecer registrarla de nuevo.
      setRegistrada(true);
      setError(`La venta quedó registrada, pero no se pudo marcar sin stock: ${mensajeDe(e)}`);
      setOcupado(false);
    }
  }

  return (
    <Formulario>
      <Text style={s.titulo}>{p.nombre}</Text>
      <Campo etiqueta="Nombre del cliente" value={cliente} onChangeText={setCliente} autoCapitalize="words" maxLength={120} />
      <View style={{ gap: 8 }}>
        <Text style={s.etiqueta}>Forma de pago</Text>
        <View style={s.chips}>
          <Chip titulo="Efectivo o transferencia" activo={cuotas === 1} onPress={() => setCuotas(1)} />
          {CUOTAS.map((n) => <Chip key={n} titulo={`Go Cuotas x${n}`} activo={cuotas === n} onPress={() => setCuotas(n)} />)}
        </View>
      </View>
      <View style={[s.tarjeta, { gap: 4 }]}>
        <View style={s.entre}><Text style={s.texto}>Total</Text><Text style={s.titulo}>{pesos(total)}</Text></View>
        {cuotas > 1 && <Text style={s.suave}>{cuotas} pagos de {pesos(valorCuota(total, cuotas))}</Text>}
      </View>
      <View style={s.entre}>
        <Text style={[s.texto, { flex: 1 }]}>Era la última unidad (marcar sin stock en WhatsApp)</Text>
        <Switch accessibilityLabel="Era la última unidad" value={ultima} onValueChange={setUltima} trackColor={{ true: C.primario, false: C.borde }} />
      </View>
      <Text style={s.suave}>Se guarda a nombre de {perfil?.nombre ?? '—'}, con la fecha y hora actuales.</Text>
      {!!error && <Aviso tipo="error">{error}</Aviso>}
      {registrada ? <Boton titulo="Ver ventas" onPress={() => router.dismissTo('/ventas')} />
        : <Boton titulo="Confirmar venta" onPress={confirmar} ocupado={ocupado} />}
    </Formulario>
  );
}
