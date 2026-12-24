export type Producto = {
  id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: string;
  imagen_url: string | null;
  disponible: boolean;
  fecha_carga: string;
  sync_estado: 'ok' | 'pendiente' | 'error';
  sync_error: string | null;
};

export type FormaPago = 'contado' | 'go_cuotas';

export type Venta = {
  id: string;
  producto_id: string;
  producto_nombre: string;
  forma_pago: FormaPago;
  cuotas: number;
  total: number;
  cliente: string;
  vendedor_nombre: string;
  vendido_at: string;
  anulada_at: string | null;
  anulada_por: string | null;
};

export type Cambios = Partial<Pick<Producto, 'nombre' | 'descripcion' | 'precio' | 'categoria' | 'disponible'>>;
export type NuevaVenta = { producto: string; cliente: string; formaPago: FormaPago; cuotas: number };

export interface Api {
  productos(): Promise<Producto[]>;
  ventas(): Promise<Venta[]>;
  /** Trae los cambios del catálogo de WhatsApp. */
  sincronizar(): Promise<void>;
  editar(id: string, cambios: Cambios): Promise<Producto>;
  vender(v: NuevaVenta): Promise<Venta>;
  anular(id: string): Promise<Venta>;
}
