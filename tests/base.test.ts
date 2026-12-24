import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { before, test } from 'node:test';

import { PGlite } from '@electric-sql/pglite';

// Corre la migración en un Postgres embebido, con lo mínimo que Supabase trae de fábrica.
const db = new PGlite();
const ANA = '00000000-0000-0000-0000-000000000001';
const BETO = '00000000-0000-0000-0000-000000000002';

async function como(rol: string, usuario: string, sql: string, args: unknown[] = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${rol}; set local app.uid = '${usuario}'`);
    return (await tx.query<any>(sql, args)).rows;
  });
}
const item = (meta_id: string, precio: number) =>
  ({ meta_id, retailer_id: `r${meta_id}`, nombre: `P${meta_id}`, descripcion: 'd', precio, categoria: 'Otros', imagen_url: null, disponible: true });
const aplicar = (items: object[], ids: string[], inicio = new Date(Date.now() + 1000)) =>
  como('service_role', '', 'select public.aplicar_catalogo($1, $2, $3)', [JSON.stringify(items), ids, inicio.toISOString()]);
const vender = (usuario: string, cliente: string, forma: string, cuotas: number) =>
  como('authenticated', usuario, `select * from public.registrar_venta((select id from public.productos where meta_id = '1'), $1, $2, $3)`, [cliente, forma, cuotas]);

before(async () => {
  await db.exec(`
    create role anon; create role authenticated; create role service_role bypassrls;
    create schema auth;
    create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb);
    create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('app.uid', true), '')::uuid $$;
    grant usage on schema auth, public to anon, authenticated, service_role;`);
  await db.exec(readFileSync(new URL('../supabase/migrations/20261222000000_inicial.sql', import.meta.url), 'utf8'));
  await db.exec(`insert into auth.users values ('${ANA}', 'ana@x.com', '{"nombre":"Ana"}'), ('${BETO}', 'beto@x.com', '{}');
    update public.perfiles set activo = true where id = '${ANA}';`);
  await aplicar([item('1', 100000), item('2', 50000)], ['1', '2']);
});

test('un usuario no habilitado no ve ni vende', async () => {
  assert.equal((await como('authenticated', ANA, 'select * from public.productos')).length, 2);
  assert.equal((await como('authenticated', BETO, 'select * from public.productos')).length, 0);
  await assert.rejects(vender(BETO, 'Juan', 'contado', 1), /no habilitado/);
  await assert.rejects(como('anon', '', 'select * from public.productos'), /permission denied/);
});

test('nadie puede escribir salteando las funciones', async () => {
  for (const sql of [
    'update public.productos set precio = 1', 'delete from public.ventas', 'update public.perfiles set activo = true',
    `select public.aplicar_catalogo('[]', '{}', now())`,
  ]) await assert.rejects(como('authenticated', ANA, sql), /permission denied/, sql);
});

test('la venta guarda quién, cuándo, cliente y total', async () => {
  const [v] = await vender(ANA, ' Juan Pérez ', 'go_cuotas', 3);
  assert.equal(v.vendedor_nombre, 'Ana');
  assert.equal(v.cliente, 'Juan Pérez');
  assert.equal(Number(v.total), 130000);
  assert.ok(Math.abs(Date.now() - v.vendido_at.getTime()) < 60_000);
  assert.equal(Number((await vender(ANA, 'Eva', 'contado', 1))[0].total), 100000);
  await assert.rejects(vender(ANA, '  ', 'contado', 1), /check/);
  await assert.rejects(vender(ANA, 'Eva', 'go_cuotas', 5), /check/);

  const [a] = await como('authenticated', ANA, 'select * from public.anular_venta($1)', [v.id]);
  assert.equal(a.anulada_por, 'Ana');
  await assert.rejects(como('authenticated', ANA, 'select * from public.anular_venta($1)', [v.id]), /ya estaba anulada/);
});

test('la sincronización respeta ediciones pendientes y recientes', async () => {
  const ver = async (id: string) => (await db.query<any>('select * from public.productos where meta_id = $1', [id])).rows[0];
  const antes = await ver('1');
  await db.exec(`update public.productos set categoria = 'Triciclos' where meta_id = '1';
    update public.productos set precio = 77, sync_estado = 'error' where meta_id = '2'`);
  await aplicar([item('1', 120000), item('2', 50000)], ['1', '2']);
  const p1 = await ver('1');
  assert.equal(Number(p1.precio), 120000);
  assert.equal(p1.categoria, 'Triciclos');
  assert.deepEqual(p1.fecha_carga, antes.fecha_carga);
  assert.equal(Number((await ver('2')).precio), 77);

  await aplicar([item('1', 5)], ['1'], new Date(Date.now() - 3_600_000)); // lectura vieja
  assert.equal(Number((await ver('1')).precio), 120000);
  assert.equal((await ver('2')).activo, false); // ya no está en Meta
  await aplicar([], []);
  assert.equal((await ver('1')).activo, true); // respuesta vacía: no oculta nada
});
