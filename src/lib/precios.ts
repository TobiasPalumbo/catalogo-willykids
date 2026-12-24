export const CUOTAS = [2, 3, 4] as const;

/** Precio con Go Cuotas: contado + 30 %, redondeado al peso. La base calcula lo mismo al vender. */
export const totalGoCuotas = (contado: number) => Math.round((contado * 130) / 100);

export const valorCuota = (total: number, cuotas: number) => Math.round(total / cuotas);

/** 150000 → "$150.000" (a mano: Intl no se comporta igual en todos los navegadores). */
export function pesos(n: number): string {
  const [entero, centavos] = n.toFixed(2).split('.');
  return `$${entero.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${centavos === '00' ? '' : `,${centavos}`}`;
}

/** Lee un precio escrito a la argentina: "150.000", "150000", "1.500,50". */
export function leerPrecioEscrito(texto: string): number | null {
  const t = texto.replace(/[$\s]/g, '');
  if (!/^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(t)) return null;
  const n = Number(t.replace(/\./g, '').replace(',', '.'));
  return n > 0 ? n : null;
}
