/**
 * Viitenumero — Finnish creditor reference number (RF-viite)
 * Implements the Finnish banking standard for reference numbers.
 */

/** Calculate Finnish reference number check digit and return full viite */
export function laskeViitenumero(pohja: string | number): string {
  const numerot = String(pohja).replace(/\D/g, "");
  if (!numerot) return "";
  const painot = [7, 3, 1];
  let summa = 0;
  for (let i = 0; i < numerot.length; i++) {
    summa += parseInt(numerot[numerot.length - 1 - i]!) * painot[i % 3]!;
  }
  const tarkiste = (10 - (summa % 10)) % 10;
  return numerot + tarkiste;
}

/** Format viite with spaces (groups of 5 from right) */
export function formatoiViitenumero(viite: string): string {
  const numerot = viite.replace(/\D/g, "");
  const ryhmia: string[] = [];
  for (let i = numerot.length; i > 0; i -= 5) {
    ryhmia.unshift(numerot.slice(Math.max(0, i - 5), i));
  }
  return ryhmia.join(" ");
}
