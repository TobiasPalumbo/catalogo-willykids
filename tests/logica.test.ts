import assert from 'node:assert/strict';
import { test } from 'node:test';

import { filtrarYOrdenar } from '../src/lib/lista.ts';
import { leerPrecioEscrito, pesos, totalGoCuotas, valorCuota } from '../src/lib/precios.ts';
import { clasificar, leerPrecio } from '../supabase/functions/_shared/meta.ts';

test('Go Cuotas: +30 % y valor de cada cuota', () => {
  assert.equal(totalGoCuotas(100000), 130000);
  assert.equal(totalGoCuotas(139900), 181870);
  assert.deepEqual([2, 3, 4].map((n) => valorCuota(130000, n)), [65000, 43333, 32500]);
});

test('formato y lectura de precios argentinos', () => {
  assert.equal(pesos(1234567), '$1.234.567');
  assert.equal(pesos(1500.5), '$1.500,50');
  assert.equal(leerPrecioEscrito('150.000'), 150000);
  assert.equal(leerPrecioEscrito('$ 1.500,50'), 1500.5);
  for (const mal of ['', '0', 'abc', '1500.50', '15.00']) assert.equal(leerPrecioEscrito(mal), null, mal);
});

test('lee los formatos de precio que puede devolver Meta', () => {
  const casos: [string, number][] = [
    ['$150.000,00', 150000], ['ARS 150,000.00', 150000], ['$150.000', 150000], ['150000', 150000],
    ['1.250.000,50 ARS', 1250000.5], ['AR$ 99,90', 99.9],
  ];
  for (const [texto, n] of casos) assert.equal(leerPrecio(texto), n, texto);
  assert.equal(leerPrecio(undefined), null);
});

test('clasifica por palabras clave', () => {
  assert.equal(clasificar('Triciclo metálico'), 'Triciclos');
  assert.equal(clasificar('Moto a BATERÍA 12V'), 'A batería');
  assert.equal(clasificar('Andador musical', 'usa bateria AA'), 'Andadores');
  assert.equal(clasificar('Pelota'), 'Otros');
});

test('filtra, busca sin acentos y ordena', () => {
  const p = (nombre: string, categoria: string, fecha_carga: string) =>
    ({ id: nombre, nombre, categoria, fecha_carga, descripcion: '', precio: 1, imagen_url: null, disponible: true, sync_estado: 'ok', sync_error: null }) as const;
  const l = [p('Ñandú', 'X', '2026-01-02'), p('Árbol', 'X', '2026-01-03'), p('Zorro', 'Y', '2026-01-01')];
  const n = (...a: [string, string | null, 'nuevos' | 'viejos' | 'az' | 'za']) => filtrarYOrdenar(l, ...a).map((x) => x.nombre);
  assert.deepEqual(n('', null, 'az'), ['Árbol', 'Ñandú', 'Zorro']);
  assert.deepEqual(n('', null, 'za'), ['Zorro', 'Ñandú', 'Árbol']);
  assert.deepEqual(n('', null, 'nuevos'), ['Árbol', 'Ñandú', 'Zorro']);
  assert.deepEqual(n('', null, 'viejos'), ['Zorro', 'Ñandú', 'Árbol']);
  assert.deepEqual(n('arbol', null, 'az'), ['Árbol']);
  assert.deepEqual(n('', 'Y', 'az'), ['Zorro']);
});
