import { totalGoCuotas } from './precios';
import type { Api, Producto, Venta } from './tipos';

// Datos inventados para probar la app sin configurar nada. Se pierden al cerrarla.
const base: [string, string, number, string, number][] = [
  ['Triciclo con manija direccional', 'Triciclos', 95000, 'Manija para adultos, capota y canasto trasero.', 2],
  ['Triciclo metálico reforzado', 'Triciclos', 68000, 'Caño reforzado, ruedas de goma eva.', 30],
  ['Andador musical 3 en 1', 'Andadores', 74500, 'Bandeja con luces y sonidos, altura regulable.', 5],
  ['Andador caminador de madera', 'Andadores', 52000, 'Madera natural, ruedas con freno.', 21],
  ['Auto a batería 12V con control', 'A batería', 420000, 'Control remoto para padres, luces y música.', 1],
  ['Moto a batería 6V', 'A batería', 185000, 'Dos velocidades, hasta 25 kg.', 12],
  ['Bicicleta rodado 12', 'Bicicletas', 139900, 'Con rueditas y canasto.', 9],
  ['Monopatín 3 ruedas con luces', 'Monopatines', 45000, 'Altura regulable, ruedas luminosas.', 16],
];
const haceDias = (d: number) => new Date(Date.now() - d * 864e5).toISOString();
const esperar = () => new Promise<void>((ok) => setTimeout(ok, 300));

export function apiDemo(): Api {
  let productos: Producto[] = base.map(([nombre, categoria, precio, descripcion, dias], i) => ({
    id: `p${i}`, nombre, categoria, precio, descripcion, imagen_url: null, disponible: true,
    fecha_carga: haceDias(dias), sync_estado: 'ok', sync_error: null,
  }));
  let ventas: Venta[] = [];

  return {
    productos: async () => productos,
    ventas: async () => ventas,
    sincronizar: esperar,
    async editar(id, cambios) {
      await esperar();
      productos = productos.map((p) => (p.id === id ? { ...p, ...cambios } : p));
      return productos.find((p) => p.id === id)!;
    },
    async vender(v) {
      await esperar();
      const p = productos.find((x) => x.id === v.producto)!;
      const venta: Venta = {
        id: `v${ventas.length}`, producto_id: p.id, producto_nombre: p.nombre, forma_pago: v.formaPago, cuotas: v.cuotas,
        total: v.formaPago === 'go_cuotas' ? totalGoCuotas(p.precio) : p.precio,
        cliente: v.cliente.trim(), vendedor_nombre: 'Usuario demo', vendido_at: new Date().toISOString(),
        anulada_at: null, anulada_por: null,
      };
      ventas = [venta, ...ventas];
      return venta;
    },
    async anular(id) {
      await esperar();
      ventas = ventas.map((x) => (x.id === id ? { ...x, anulada_at: new Date().toISOString(), anulada_por: 'Usuario demo' } : x));
      return ventas.find((x) => x.id === id)!;
    },
  };
}
