import { createClient } from 'npm:@supabase/supabase-js@2';
import { type Cambios, type Config, enviarCambios, estadoEnvio, leerCatalogo } from '../_shared/meta.ts';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const responder = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

const claveServidor = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ??
  JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}').default;
const db = createClient(Deno.env.get('SUPABASE_URL')!, claveServidor, { auth: { persistSession: false } });

function config(): Config {
  const catalogo = Deno.env.get('META_CATALOG_ID');
  const token = Deno.env.get('META_ACCESS_TOKEN');
  if (!catalogo || !token) throw new Error('Falta configurar META_CATALOG_ID y META_ACCESS_TOKEN');
  const version = Deno.env.get('META_API_VERSION') ?? 'v27.0';
  return { base: `https://graph.facebook.com/${version}`, catalogo, token, moneda: Deno.env.get('META_MONEDA') ?? 'ARS' };
}

/** Lanza si la base devolvió un error; si no, devuelve los datos. */
async function ok<T>(consulta: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await consulta;
  if (error) throw new Error(error.message);
  return data;
}

function validar(e: Record<string, unknown>) {
  const c: Cambios & { categoria?: string } = {};
  const texto = (campo: string, max: number) => {
    const v = e[campo];
    if (typeof v !== 'string' || !v.trim() || v.length > max) throw new Error(`Revisá el campo "${campo}"`);
    return v.trim();
  };
  if ('nombre' in e) c.nombre = texto('nombre', 100);
  if ('descripcion' in e) c.descripcion = texto('descripcion', 5000);
  if ('categoria' in e) c.categoria = texto('categoria', 40);
  if ('precio' in e) {
    if (typeof e.precio !== 'number' || !(e.precio > 0) || e.precio > 1e11) throw new Error('El precio no es válido');
    c.precio = Math.round(e.precio * 100) / 100;
  }
  if ('disponible' in e) c.disponible = e.disponible === true;
  return c;
}

async function editar(id: string, entrada: Record<string, unknown>) {
  const cambios = validar(entrada);
  const actual = await ok(db.from('productos').select('*').eq('id', id).single());
  const { categoria: _, ...paraMeta } = cambios;
  const campos = [...new Set([...actual.campos_pendientes, ...Object.keys(paraMeta)])] as (keyof Cambios)[];
  const marca = new Date().toISOString();

  let producto = await ok(
    db.from('productos').update({
      ...cambios,
      actualizado_at: marca,
      ...(campos.length && { campos_pendientes: campos, sync_estado: 'pendiente', sync_error: null, sync_handle: null }),
    }).eq('id', id).select().single(),
  );
  if (!campos.length) return producto;

  const envio = await Promise.resolve()
    .then(() => enviarCambios(config(), producto.retailer_id,
      Object.fromEntries(campos.map((c) => [c, c === 'precio' ? Number(producto.precio) : producto[c]]))))
    .catch((e: Error) => ({ estado: 'error' as const, error: e.message, handle: undefined }));

  // Si otra persona editó mientras tanto, su edición es la que define el estado.
  const final = await ok(
    db.from('productos').update({
      sync_estado: envio.estado,
      sync_error: envio.error ?? null,
      sync_handle: envio.handle ?? null,
      ...(envio.estado === 'ok' && { campos_pendientes: [] }),
    }).eq('id', id).eq('actualizado_at', marca).select().maybeSingle(),
  );
  producto = final ?? (await ok(db.from('productos').select('*').eq('id', id).single()));
  return producto;
}

async function sincronizar() {
  const cfg = config();
  // Primero se resuelven los envíos que habían quedado en proceso.
  const pendientes = await ok(
    db.from('productos').select('id, sync_handle, actualizado_at').eq('sync_estado', 'pendiente').not('sync_handle', 'is', null),
  );
  for (const p of pendientes ?? []) {
    const e = await estadoEnvio(cfg, p.sync_handle).catch(() => null);
    if (!e || e.estado === 'pendiente') continue;
    await ok(
      db.from('productos').update({
        sync_estado: e.estado,
        sync_error: e.error ?? null,
        sync_handle: null,
        ...(e.estado === 'ok' && { campos_pendientes: [] }),
      }).eq('id', p.id).eq('actualizado_at', p.actualizado_at),
    );
  }
  const inicio = new Date().toISOString();
  const { items, ids, omitidos } = await leerCatalogo(cfg);
  await ok(db.rpc('aplicar_catalogo', { p_items: items, p_ids: ids, p_inicio: inicio }));
  return { leidos: items.length, omitidos };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const jwt = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
    const { data: { user } } = await db.auth.getUser(jwt);
    const perfil = user && (await ok(db.from('perfiles').select('activo').eq('id', user.id).maybeSingle()));
    if (!perfil?.activo) return responder({ error: 'Usuario no habilitado' }, 403);

    const { accion, id, cambios } = await req.json();
    if (accion === 'editar') return responder(await editar(id, cambios ?? {}));
    if (accion === 'sincronizar') return responder(await sincronizar());
    return responder({ error: 'Acción desconocida' }, 400);
  } catch (e) {
    return responder({ error: e instanceof Error ? e.message : String(e) }, 400);
  }
});
