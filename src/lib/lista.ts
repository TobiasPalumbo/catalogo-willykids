import type { Producto } from './tipos';

export const ORDENES = {
  nuevos: 'Más nuevos',
  viejos: 'Más antiguos',
  az: 'A → Z',
  za: 'Z → A',
} as const;
export type Orden = keyof typeof ORDENES;

const normalizar = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export function filtrarYOrdenar(productos: Producto[], busqueda: string, categoria: string | null, orden: Orden) {
  const palabras = normalizar(busqueda).split(/\s+/).filter(Boolean);
  const porNombre = (a: Producto, b: Producto) => {
    const x = normalizar(a.nombre);
    const y = normalizar(b.nombre);
    return x < y ? -1 : x > y ? 1 : 0;
  };
  const porFecha = (a: Producto, b: Producto) => Date.parse(a.fecha_carga) - Date.parse(b.fecha_carga);
  return productos
    .filter((p) => {
      const texto = normalizar(`${p.nombre} ${p.descripcion}`);
      return (!categoria || p.categoria === categoria) && palabras.every((w) => texto.includes(w));
    })
    .sort((a, b) => {
      if (orden === 'az') return porNombre(a, b);
      if (orden === 'za') return porNombre(b, a);
      return (orden === 'viejos' ? porFecha(a, b) : porFecha(b, a)) || porNombre(a, b);
    });
}
