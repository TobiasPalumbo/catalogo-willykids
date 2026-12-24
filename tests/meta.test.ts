import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { after, before, test } from 'node:test';

import { type Config, enviarCambios, leerCatalogo } from '../supabase/functions/_shared/meta.ts';

// Servidor que imita las respuestas documentadas de Meta.
let modo = 'ok';
let recibido: any;
let consultas = 0;
let cfg: Config;
const servidor = createServer(async (req, res) => {
  const url = new URL(req.url!, 'http://x');
  const enviar = (o: unknown, status = 200) => { res.writeHead(status); res.end(JSON.stringify(o)); };
  if (req.headers.authorization !== 'Bearer secreto') return enviar({ error: { message: 'token' } }, 401);
  if (url.pathname === '/cat/products') {
    return url.searchParams.get('after')
      ? enviar({ data: [{ id: '2', retailer_id: 'b', name: 'Sin precio' }], paging: { cursors: { after: 'z' } } })
      : enviar({
          data: [{ id: '1', retailer_id: 'a', name: 'Triciclo', price: '$95.000,00', availability: 'out of stock', image_url: 'u' }],
          paging: { cursors: { after: 'k' }, next: 'http://sig' },
        });
  }
  if (url.pathname === '/cat/items_batch') {
    let cuerpo = '';
    for await (const parte of req) cuerpo += parte;
    recibido = JSON.parse(cuerpo);
    if (modo === 'rechazo') return enviar({ handles: [], validation_status: [{ retailer_id: 'a', errors: [{ message: 'precio inválido' }] }] });
    return enviar({ handles: ['h1'] });
  }
  consultas++;
  if (modo === 'lento') return enviar({ data: [{ status: 'started', errors_total_count: 0 }] });
  if (modo === 'falla') return enviar({ data: [{ status: 'finished', errors_total_count: 1, errors: [{ message: 'no existe' }] }] });
  return enviar({ data: [{ status: consultas > 1 ? 'finished' : 'started', errors_total_count: 0 }] });
});
before(async () => {
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  cfg = { base: `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`, catalogo: 'cat', token: 'secreto', moneda: 'ARS' };
});
after(() => servidor.close());

test('lee todas las páginas y avisa qué productos omitió', async () => {
  const r = await leerCatalogo(cfg);
  assert.deepEqual(r.ids, ['1', '2']);
  assert.deepEqual(r.omitidos, ['Sin precio']);
  assert.deepEqual(r.items, [{
    meta_id: '1', retailer_id: 'a', nombre: 'Triciclo', descripcion: '', precio: 95000,
    categoria: 'Triciclos', imagen_url: 'u', disponible: false,
  }]);
});

test('manda solo lo que cambió y espera la confirmación', async () => {
  consultas = 0;
  assert.deepEqual(await enviarCambios(cfg, 'a', { precio: 99000 }, 5), { estado: 'ok' });
  assert.deepEqual(recibido, {
    item_type: 'PRODUCT_ITEM', allow_upsert: false,
    requests: [{ method: 'UPDATE', data: { id: 'a', price: '99000.00 ARS' } }],
  });
});

test('informa rechazos, fallas en segundo plano y demoras', async () => {
  modo = 'rechazo';
  assert.deepEqual(await enviarCambios(cfg, 'a', { precio: 1 }, 5), { estado: 'error', error: 'precio inválido' });
  modo = 'falla';
  assert.deepEqual(await enviarCambios(cfg, 'a', { nombre: 'x' }, 5), { estado: 'error', error: 'no existe' });
  modo = 'lento';
  assert.deepEqual(await enviarCambios(cfg, 'a', { nombre: 'x' }, 5), { estado: 'pendiente', handle: 'h1' });
  await assert.rejects(enviarCambios({ ...cfg, token: 'malo' }, 'a', { nombre: 'x' }, 5), /Meta: token/);
});
