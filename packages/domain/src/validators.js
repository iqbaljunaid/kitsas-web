/**
 * Validaattorit — Zod-skeemoja ja algoritmeja.
 * Portit: kitsas/validator/, kitsas/laskutus/iban.cpp, kitsas/laskutus/viitenumero.cpp
 */
import { z } from "zod";
// ---------------------------------------------------------------------------
// IBAN — port of kitsas/laskutus/iban.cpp : Iban::isValid() + ibanModulo()
// ---------------------------------------------------------------------------
function ibanModulo(iban) {
    // Siirrä 4 ensimmäistä merkkiä loppuun
    const siirto = iban.slice(4) + iban.slice(0, 4);
    // Muunna kirjaimet numeropareiksi
    let apu = "";
    for (const merkki of siirto) {
        if (/\d/.test(merkki)) {
            apu += merkki;
        }
        else if (/[A-Z]/.test(merkki)) {
            apu += (merkki.charCodeAt(0) - 55).toString().padStart(2, "0");
        }
        else {
            return -1;
        }
    }
    // Laske modulo 97 paloissa
    let eka = apu.slice(0, 9);
    let luku = BigInt(eka);
    let jaannos = Number(luku % 97n);
    apu = apu.slice(9);
    while (apu.length > 0) {
        const tama = jaannos.toString().padStart(2, "0") + apu.slice(0, 7);
        luku = BigInt(tama);
        jaannos = Number(luku % 97n);
        apu = apu.slice(7);
    }
    return jaannos;
}
export function ibanValidi(tilinumero) {
    const siivottu = tilinumero.toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (siivottu.startsWith("FI") && siivottu.length !== 18)
        return false;
    if (siivottu.length < 10 || siivottu.length > 32)
        return false;
    if (!/^[A-Z]{2}\d{2}/.test(siivottu))
        return false;
    return ibanModulo(siivottu) === 1;
}
export const ibanSchema = z
    .string()
    .refine(ibanValidi, { message: "Virheellinen IBAN-tilinumero" });
// ---------------------------------------------------------------------------
// Suomalainen viite — port of kitsas/laskutus/viitenumero.cpp
// ---------------------------------------------------------------------------
function laskeTarkaste(pohja) {
    let summa = 0;
    let indeksi = 0;
    for (let i = pohja.length - 1; i >= 0; i--) {
        const numero = parseInt(pohja[i], 10);
        if (i % 3 === 0)
            summa += 7 * numero;
        else if (i % 3 === 1)
            summa += 3 * numero;
        else
            summa += numero;
        // Note: indeksi tracks position from right
        void indeksi;
        indeksi++;
    }
    // Recalculate correctly (right-to-left, cycling 7-3-1)
    summa = 0;
    indeksi = 0;
    for (let i = pohja.length - 1; i >= 0; i--) {
        const numero = parseInt(pohja[i], 10);
        const paino = [7, 3, 1][indeksi % 3];
        summa += paino * numero;
        indeksi++;
    }
    return ((10 - (summa % 10)) % 10).toString();
}
export function viiteValidi(viite) {
    const siivottu = viite.replace(/\s/g, "");
    if (siivottu.startsWith("RF")) {
        // RF-viite — käytä IBAN-moduloa
        return ibanModulo(siivottu) === 1;
    }
    if (siivottu.length < 4 || siivottu.length > 23)
        return false;
    const pohja = siivottu.slice(0, -1);
    const tarkaste = siivottu.slice(-1);
    return tarkaste === laskeTarkaste(pohja);
}
export const viiteSchema = z
    .string()
    .refine(viiteValidi, { message: "Virheellinen viitenumero" });
// ---------------------------------------------------------------------------
// Y-tunnus (Finnish business ID) — format: 1234567-8
// ---------------------------------------------------------------------------
export function ytunnusValidi(ytunnus) {
    const pattern = /^(\d{7})-(\d)$/;
    const match = pattern.exec(ytunnus);
    if (!match)
        return false;
    const numero = match[1];
    const tarkaste = parseInt(match[2], 10);
    const painot = [7, 9, 10, 5, 8, 4, 2];
    let summa = 0;
    for (let i = 0; i < 7; i++) {
        summa += parseInt(numero[i], 10) * painot[i];
    }
    const jaannos = summa % 11;
    if (jaannos === 1)
        return false; // Ei kelpaa
    const laskettu = jaannos === 0 ? 0 : 11 - jaannos;
    return laskettu === tarkaste;
}
export const ytunnusSchema = z
    .string()
    .regex(/^\d{7}-\d$/, "Muoto: 1234567-8")
    .refine(ytunnusValidi, { message: "Virheellinen Y-tunnus" });
// ---------------------------------------------------------------------------
// ISO-päivämäärä
// ---------------------------------------------------------------------------
export const pvmSchema = z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Muoto: YYYY-MM-DD")
    .refine((s) => !isNaN(Date.parse(s)), { message: "Virheellinen päivämäärä" });
// ---------------------------------------------------------------------------
// Tosite-skeema
// ---------------------------------------------------------------------------
export const tositeSchema = z.object({
    pvm: pvmSchema,
    tyyppi: z.number().int().nonnegative(),
    tila: z.number().int().nonnegative(),
    otsikko: z.string().max(200).optional(),
    sarja: z.string().max(10).optional(),
    viite: z.string().max(64).optional(),
    erapvm: pvmSchema.optional(),
    laskupvm: pvmSchema.optional(),
});
