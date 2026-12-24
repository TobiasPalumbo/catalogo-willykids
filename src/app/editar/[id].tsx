import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Formulario } from '@/components/Formulario';
import { Aviso, Boton, Campo, Chip, s } from '@/components/ui';
import { SinProducto } from '@/components/SinProducto';
import { mensajeDe, useEstado } from '@/lib/estado';
import { leerPrecioEscrito, pesos, totalGoCuotas } from '@/lib/precios';
import type { Cambios, Producto } from '@/lib/tipos';

// Si se entró por un link directo no hay pantalla anterior.
const volver = (id: string) => (router.canGoBack() ? router.back() : router.replace(`/producto/${id}`));

export default function Editar() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { productos } = useEstado();
  const p = productos.find((x) => x.id === id);
  if (!p) return <SinProducto />;
  return <FormularioEdicion original={p} categorias={[...new Set(productos.map((x) => x.categoria))].sort()} />;
}

function FormularioEdicion({ original, categorias }: { original: Producto; categorias: string[] }) {
  const { editar } = useEstado();
  // Se compara contra lo que había al abrir, no contra lo que pueda llegar de una sincronización.
  const [inicial] = useState(original);
  const [nombre, setNombre] = useState(inicial.nombre);
  const [precio, setPrecio] = useState(pesos(inicial.precio).slice(1));
  const [descripcion, setDescripcion] = useState(inicial.descripcion);
  const [categoria, setCategoria] = useState(inicial.categoria);
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const valor = leerPrecioEscrito(precio);

  async function guardar() {
    if (!nombre.trim() || !categoria.trim()) return setError('Completá el nombre y el tipo de producto.');
    if (valor === null) return setError('Escribí un precio válido, por ejemplo 150.000');
    // Solo se manda lo que cambió, para no pisar lo que haya editado otra persona.
    const cambios: Cambios = {};
    if (nombre.trim() !== inicial.nombre) cambios.nombre = nombre.trim();
    if (descripcion.trim() !== inicial.descripcion.trim()) cambios.descripcion = descripcion.trim();
    if (categoria.trim() !== inicial.categoria) cambios.categoria = categoria.trim();
    if (valor !== Number(inicial.precio)) cambios.precio = valor;
    if (cambios.descripcion === '') return setError('WhatsApp exige una descripción: no puede quedar vacía.');
    if (!Object.keys(cambios).length) return volver(inicial.id);

    setOcupado(true);
    setError('');
    try {
      await editar(inicial.id, cambios);
      volver(inicial.id); // El detalle muestra si el cambio llegó a WhatsApp.
    } catch (e) {
      setError(mensajeDe(e));
      setOcupado(false);
    }
  }

  return (
    <Formulario>
      <Campo etiqueta="Nombre" value={nombre} onChangeText={setNombre} maxLength={100} />
      <Campo
        etiqueta="Precio en efectivo o transferencia" value={precio} onChangeText={setPrecio} keyboardType="decimal-pad"
        ayuda={valor === null ? 'Ejemplo: 150.000' : `${pesos(valor)} · Go Cuotas: ${pesos(totalGoCuotas(valor))}`}
      />
      <Campo etiqueta="Descripción" value={descripcion} onChangeText={setDescripcion} maxLength={5000} multiline style={{ minHeight: 130, textAlignVertical: 'top' }} />
      <Campo etiqueta="Tipo de producto" value={categoria} onChangeText={setCategoria} maxLength={40} ayuda="Elegí uno o escribí uno nuevo. Solo se usa en esta app." />
      <View style={s.chips}>
        {categorias.map((c) => <Chip key={c} titulo={c} activo={c === categoria} onPress={() => setCategoria(c)} />)}
      </View>
      {!!error && <Aviso tipo="error">{error}</Aviso>}
      <Boton titulo="Guardar cambios" onPress={guardar} ocupado={ocupado} />
    </Formulario>
  );
}
