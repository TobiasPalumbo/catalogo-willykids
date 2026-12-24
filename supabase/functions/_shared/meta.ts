// Comunicación con el catálogo de Meta (Commerce Manager). Sin dependencias, para poder probarlo con Node.

export type Config = { base: string; catalogo: string; token: string; moneda: string };
export type Cambios = { nombre?: string; descripcion?: string; precio?: number; disponible?: boolean };
export type ItemMeta = {
  meta_id: string;
  retailer_id: string;
  nombre: string;
  descripcion: string;
  precio: number;
  categoria: string;
  imagen_url: string | null;
  disponible: boolean;
};
export type Envio = { estado: 'ok' | 'pendiente' | 'error'; error?: string; handle?: string };

const REGLAS: [string, RegExp][] = [
  ['A batería', /bateria|electric|12 ?v\b|6 ?v\b|24 ?v\b/],
  ['Triciclos', /triciclo/],
  ['Andadores', /andador|caminador/],
  ['Bicicletas', /bicicleta|\bbici\b|balance|rodado/],
  ['Monopatines', /monopatin|scooter/],
  ['Cochecitos', /cochecito|coche|paseo|paraguita/],
  ['Karting y pata-pata', /karting|pata ?-?pata|buggy/],
];

export function clasificar(nombre: string, descripcion = ''): string {
  // El nombre manda; la descripción solo se usa si el nombre no alcanza.
  for (const texto of [nombre, descripcion]) {
    const t = texto.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const regla = REGLAS.find(([, re]) => re.test(t));
    if (regla) return regla[0];
  }
  return 'Otros';
}

/** Meta devuelve el precio como texto con formato ("$150.000,00", "ARS 150,000.00"). */
export function leerPrecio(texto: unknown): number | null {
  const s = String(texto ?? '').replace(/[^\d.,]/g, '').replace(/^[.,]+|[.,]+$/g, '');
  if (!s) return null;
  const decimales = s.match(/[.,](\d{1,2})$/);
  const entero = (decimales ? s.slice(0, -decimales[0].length) : s).replace(/[.,]/g, '');
  return Number(`${entero || 0}.${decimales?.[1] ?? 0}`);
}

async function pedir(url: string, cfg: Config, init: RequestInit = {}) {
  const r = await fetch(url, {
    ...init,
    headers: { ...init.headers, Authorization: `Bearer ${cfg.token}` },
    signal: AbortSignal.timeout(20_000),
  });
  const json = await r.json().catch(() => null);
  if (!r.ok || !json || json.error) {
    throw new Error(`Meta: ${json?.error?.message ?? `respuesta ${r.status}`}`);
  }
  return json;
}

export async function leerCatalogo(cfg: Config) {
  const items: ItemMeta[] = [];
  const ids: string[] = [];
  const omitidos: string[] = [];
  const campos = 'id,retailer_id,name,description,price,image_url,availability';
  let despues = '';
  do {
    const q = new URLSearchParams({ fields: campos, limit: '100', ...(despues && { after: despues }) });
    const pagina = await pedir(`${cfg.base}/${cfg.catalogo}/products?${q}`, cfg);
    for (const p of pagina.data) {
      ids.push(p.id);
      const precio = leerPrecio(p.price);
      if (precio === null || !p.name) {
        omitidos.push(p.name ?? p.id);
        continue;
      }
      items.push({
        meta_id: p.id,
        retailer_id: p.retailer_id,
        nombre: p.name,
        descripcion: p.description ?? '',
        precio,
        categoria: clasificar(p.name, p.description),
        imagen_url: p.image_url ?? null,
        disponible: (p.availability ?? 'in stock') === 'in stock',
      });
    }
    despues = pagina.paging?.next ? (pagina.paging.cursors?.after ?? '') : '';
  } while (despues);
  return { items, ids, omitidos };
}

export async function estadoEnvio(cfg: Config, handle: string): Promise<Envio> {
  const q = new URLSearchParams({ handle });
  const { data } = await pedir(`${cfg.base}/${cfg.catalogo}/check_batch_request_status?${q}`, cfg);
  const e = data?.[0];
  const estado = String(e?.status ?? '').toLowerCase();
  if (e?.errors_total_count > 0 || ['error', 'canceled'].includes(estado)) {
    return { estado: 'error', error: e?.errors?.[0]?.message ?? 'Meta rechazó el cambio' };
  }
  return estado === 'finished' ? { estado: 'ok' } : { estado: 'pendiente', handle };
}

export async function enviarCambios(cfg: Config, retailerId: string, c: Cambios, esperaMs = 1500): Promise<Envio> {
  const data: Record<string, string> = { id: retailerId };
  if (c.nombre !== undefined) data.title = c.nombre;
  if (c.descripcion !== undefined) data.description = c.descripcion;
  if (c.precio !== undefined) data.price = `${c.precio.toFixed(2)} ${cfg.moneda}`;
  if (c.disponible !== undefined) data.availability = c.disponible ? 'in stock' : 'out of stock';

  const r = await pedir(`${cfg.base}/${cfg.catalogo}/items_batch`, cfg, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      item_type: 'PRODUCT_ITEM',
      allow_upsert: false,
      requests: [{ method: 'UPDATE', data }],
    }),
  });
  const rechazo = r.validation_status?.flatMap((v: { errors?: { message: string }[] }) => v.errors ?? [])[0];
  if (rechazo) return { estado: 'error', error: rechazo.message };
  const handle = r.handles?.[0];
  if (!handle) return { estado: 'error', error: 'Meta no aceptó el cambio' };

  // Meta procesa en segundo plano: se espera unos segundos por el resultado real.
  for (let i = 0; i < 4; i++) {
    await new Promise((ok) => setTimeout(ok, esperaMs));
    // Si falla la consulta, el cambio ya fue enviado: queda pendiente y se revisa luego.
    const e = await estadoEnvio(cfg, handle).catch(() => null);
    if (e && e.estado !== 'pendiente') return e;
  }
  return { estado: 'pendiente', handle };
}
