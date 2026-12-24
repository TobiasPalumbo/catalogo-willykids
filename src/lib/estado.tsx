import { createContext, type ReactNode, use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState } from 'react-native';

import { apiDemo } from './apiDemo';
import { apiSupabase } from './apiSupabase';
import { supabase } from './supabase';
import type { Cambios, NuevaVenta, Producto, Venta } from './tipos';

export const esDemo = !supabase;
const api = supabase ? apiSupabase(supabase) : apiDemo();

export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : 'Ocurrió un error');

const CINCO_MINUTOS = 5 * 60_000;

type Perfil = { nombre: string; activo: boolean };
type Estado = {
  /** undefined = todavía no se sabe si hay sesión. */
  usuario: string | null | undefined;
  perfil: Perfil | null;
  productos: Producto[];
  ventas: Venta[];
  cargando: boolean;
  error: string | null;
  refrescar(): Promise<void>;
  editar(id: string, cambios: Cambios): Promise<Producto>;
  vender(v: NuevaVenta): Promise<void>;
  anular(id: string): Promise<void>;
  salir(): Promise<void>;
};

const Contexto = createContext<Estado | null>(null);
export const useEstado = () => use(Contexto)!;

export function ProveedorEstado({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<string | null | undefined>(esDemo ? 'demo' : undefined);
  const [perfil, setPerfil] = useState<Perfil | null>(esDemo ? { nombre: 'Usuario demo', activo: true } : null);
  const [productos, setProductos] = useState<Producto[]>([]);
  const [ventas, setVentas] = useState<Venta[]>([]);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const enCurso = useRef(false);
  const ultima = useRef(0);

  useEffect(() => {
    if (!supabase) return;
    const db = supabase;
    const { data } = db.auth.onAuthStateChange((_evento, sesion) => setUsuario(sesion?.user.id ?? null));
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') db.auth.startAutoRefresh();
      else db.auth.stopAutoRefresh();
    });
    return () => {
      data.subscription.unsubscribe();
      sub.remove();
    };
  }, []);

  const refrescar = useCallback(async () => {
    if (!usuario || enCurso.current) return;
    enCurso.current = true;
    setCargando(true);
    setError(null);
    const leer = async () => {
      const [p, v] = await Promise.all([api.productos(), api.ventas()]);
      setProductos(p);
      setVentas(v);
    };
    try {
      if (supabase) {
        const { data, error: e } = await supabase.from('perfiles').select('nombre, activo').eq('id', usuario).maybeSingle();
        if (e) throw new Error(e.message);
        setPerfil(data);
        if (!data?.activo) {
          setError('Tu usuario todavía no está habilitado. Pedile a la persona administradora que lo active.');
          return;
        }
      }
      // Primero lo guardado (rápido) y después lo nuevo de WhatsApp.
      await leer();
      await api.sincronizar();
      await leer();
    } catch (e) {
      setError(mensajeDe(e));
    } finally {
      enCurso.current = false;
      ultima.current = Date.now();
      setCargando(false);
    }
  }, [usuario]);

  useEffect(() => {
    if (usuario) refrescar();
    else {
      setProductos([]);
      setVentas([]);
    }
  }, [usuario, refrescar]);

  // Una pestaña que quedó abierta se pone al día al volver a ella.
  useEffect(() => {
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active' && Date.now() - ultima.current > CINCO_MINUTOS) refrescar();
    });
    return () => sub.remove();
  }, [refrescar]);

  const valor = useMemo<Estado>(
    () => ({
      usuario, perfil, productos, ventas, cargando, error, refrescar,
      async editar(id, cambios) {
        const nuevo = await api.editar(id, cambios);
        setProductos((l) => l.map((p) => (p.id === id ? nuevo : p)));
        return nuevo;
      },
      async vender(v) {
        const venta = await api.vender(v);
        setVentas((l) => [venta, ...l]);
      },
      async anular(id) {
        const venta = await api.anular(id);
        setVentas((l) => l.map((x) => (x.id === id ? venta : x)));
      },
      async salir() {
        await supabase?.auth.signOut();
      },
    }),
    [usuario, perfil, productos, ventas, cargando, error, refrescar],
  );
  return <Contexto value={valor}>{children}</Contexto>;
}
