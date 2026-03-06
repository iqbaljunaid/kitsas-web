/**
 * ALV-koodit (VAT type codes) — käytetään vienneissä.
 * Vastaavat kitsas/db/verotyyppimodel.cpp logiikkaa.
 */
export const AlvKoodi = {
  /** Ei ALV-käsittelyä */
  EIALV: 0,
  /** Tavallinen myynti */
  MYYNNIT_NETTO: 11,
  /** Ostot */
  OSTOT_NETTO: 21,
  /** Yhteisömyynti (EU) */
  YHTEISOM_MYYNNIT: 12,
  /** Yhteisöostot (EU) */
  YHTEISOM_OSTOT: 22,
  /** Rakennuspalveluiden myynti */
  RAKENNUSPALVELU_MYYNTI: 14,
  /** Rakennuspalveluiden osto */
  RAKENNUSPALVELU_OSTO: 24,
  /** Tavaroiden tuonti */
  TAVAROIDEN_TUONTI: 25,
  /** Marginaaliverotus myynti */
  MARGINAALI_MYYNTI: 15,
  /** Marginaaliverotus osto */
  MARGINAALI_OSTO: 26,
  /** Verollinen myynti (brutto) */
  MYYNNIT_BRUTTO: 16,
  /** Verollinen osto (brutto) */
  OSTOT_BRUTTO: 27,
  /** ALV-kirjaus (ei suoraa käyttöä) */
  ALVKIRJAUS: 44,
  /** Maksuperusteinen — odottaa */
  MAKSUPERUSTEINEN_MYYNTI: 51,
  MAKSUPERUSTEINEN_OSTO: 61,
  MAKSUPERUSTEINEN_MYYNTI_MAKSETTU: 52,
  MAKSUPERUSTEINEN_OSTO_MAKSETTU: 62,
} as const;

export type AlvKoodi = (typeof AlvKoodi)[keyof typeof AlvKoodi];

/** Onko koodi ostopuolen koodi */
export function onkoOstokoodi(koodi: AlvKoodi): boolean {
  return koodi >= 20 && koodi < 70;
}

/** Onko koodi myyntipuolen koodi */
export function onkoMyyntikoodi(koodi: AlvKoodi): boolean {
  return koodi >= 10 && koodi < 20;
}

/** ALV-prosentti — yleiset kannat Suomessa (2024) */
export const AlvProsentti = {
  NOLLA: 0,
  ALENNETTU_1: 10,
  ALENNETTU_2: 14,
  YLEINEN: 25.5,
} as const;
