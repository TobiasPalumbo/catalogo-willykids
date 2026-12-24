import type { SupabaseClient } from '@supabase/supabase-js';

import type { Api, Producto, Venta } from './tipos';

const TANDA = 1000;

export function apiSupabase(db: SupabaseClient): Api {
  async function funcion<T>(body: object): Promise<T> {
    const { data, error } = await db.functions.invoke('catalogo', { body });
    if (error) {
      const detalle = await (error as { context?: Response }).context?.json?.().catch(() => null);
      throw new Error(detalle?.error ?? 'No se pudo conectar con el servidor');
    }
    return data as T;
  }
  async function rpc(nombre: string, args: object): Promise<Venta> {
    const { data, error } = await db.rpc(nombre, args);
    if (error) throw new Error(error.message);
    return data as Venta;
  }

  return {
    async productos() {
      const todos: Producto[] = [];
      for (;;) {
        const { data, error } = await db
          .from('productos').select('*').eq('activo', true).order('id')
          .range(todos.length, todos.length + TANDA - 1);
        if (error) throw new Error(error.message);
        todos.push(...(data as Producto[]));
        if (data.length < TANDA) return todos;
      }
    },
    async ventas() {
      const { data, error } = await db.from('ventas').select('*').order('vendido_at', { ascending: false }).limit(500);
      if (error) throw new Error(error.message);
      return data as Venta[];
    },
    sincronizar: () => funcion({ accion: 'sincronizar' }),
    editar: (id, cambios) => funcion({ accion: 'editar', id, cambios }),
    vender: (v) =>
      rpc('registrar_venta', { p_producto: v.producto, p_cliente: v.cliente, p_forma_pago: v.formaPago, p_cuotas: v.cuotas }),
    anular: (id) => rpc('anular_venta', { p_venta: id }),
  };
}
