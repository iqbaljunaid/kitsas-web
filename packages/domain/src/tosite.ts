/**
 * Tosite — kirjanpitotosite (voucher/document).
 * Port of kitsas/model/tosite.h enums and field keys.
 */

/** Tositteen kenttäavaimet (string-avaimet JSON-rakenteessa) */
export const TositeAvain = {
  ID: "id",
  PVM: "pvm",
  TYYPPI: "tyyppi",
  TILA: "tila",
  TUNNISTE: "tunniste",
  OTSIKKO: "otsikko",
  KUMPPANI: "kumppani",
  LISATIEDOT: "lisatiedot",
  ALV: "alv",
  SARJA: "sarja",
  TILIOTE: "tiliote",
  LASKUPVM: "laskupvm",
  ERAPVM: "erapvm",
  VIITE: "viite",
  KIERTO: "kierto",
  PORTAALI: "portaali",
  HUOMIO: "huomio",
  KOMMENTIT: "kommentit",
  KOMMENTTI: "kommentti",
  TILIOTERIVI: "tilioterivi",
  MAVENTAID: "maventaid",
} as const;

export type TositeAvain = (typeof TositeAvain)[keyof typeof TositeAvain];

/** Tositteen tila — port of Tosite::Tila */
export const TositeTila = {
  POISTETTU: 0,
  MALLIPOHJA: 5,
  HYLATTY: 10,
  SAAPUNUT: 20,
  TARKASTETTU: 30,
  HYVAKSYTTY: 40,
  LUONNOS: 50,
  VALMISLASKU: 80,
  KIRJANPIDOSSA: 100,
  LAHETETAAN: 101,
  LAHETYSVIRHE: 102,
  LAHETETTYLASKU: 110,
  TOIMITETTULASKU: 113,
  AVATTULASKU: 114,
  MUISTUTETTU: 120,
} as const;

export type TositeTila = (typeof TositeTila)[keyof typeof TositeTila];

/** Tositteen virhebittimaski — port of Tosite::Virheet */
export const TositeVirhe = {
  PVMPUUTTUU: 0b1,
  PVMLUKITTU: 0b10,
  PVMALV: 0b100,
  EITASMAA: 0b1000,
  TILIPUUTTUU: 0b100000,
  EIAVOINTAKUTTA: 0b1000000,
  EITASMAAPVM: 0b10000000,
} as const;

export type TositeVirhe = (typeof TositeVirhe)[keyof typeof TositeVirhe];

/** Tositteen tilan tekstikuvaus */
export function tositeTilaTeksti(tila: number, kieli: string = "fi"): string {
  const tekstit: Record<string, Record<number, string>> = {
    fi: {
      [TositeTila.POISTETTU]: "Poistettu",
      [TositeTila.MALLIPOHJA]: "Mallipohja",
      [TositeTila.HYLATTY]: "Hylätty",
      [TositeTila.SAAPUNUT]: "Saapunut",
      [TositeTila.TARKASTETTU]: "Tarkastettu",
      [TositeTila.HYVAKSYTTY]: "Hyväksytty",
      [TositeTila.LUONNOS]: "Luonnos",
      [TositeTila.VALMISLASKU]: "Valmislasku",
      [TositeTila.KIRJANPIDOSSA]: "Kirjanpidossa",
      [TositeTila.LAHETETAAN]: "Lähetetään",
      [TositeTila.LAHETYSVIRHE]: "Lähetysvirhe",
      [TositeTila.LAHETETTYLASKU]: "Lähetetty lasku",
      [TositeTila.TOIMITETTULASKU]: "Toimitettu lasku",
      [TositeTila.AVATTULASKU]: "Avattu lasku",
      [TositeTila.MUISTUTETTU]: "Muistutettu",
    },
    en: {
      [TositeTila.POISTETTU]: "Deleted",
      [TositeTila.MALLIPOHJA]: "Template",
      [TositeTila.HYLATTY]: "Rejected",
      [TositeTila.SAAPUNUT]: "Received",
      [TositeTila.TARKASTETTU]: "Checked",
      [TositeTila.HYVAKSYTTY]: "Approved",
      [TositeTila.LUONNOS]: "Draft",
      [TositeTila.VALMISLASKU]: "Ready invoice",
      [TositeTila.KIRJANPIDOSSA]: "Accounted",
      [TositeTila.LAHETETAAN]: "Sending",
      [TositeTila.LAHETYSVIRHE]: "Send error",
      [TositeTila.LAHETETTYLASKU]: "Sent invoice",
      [TositeTila.TOIMITETTULASKU]: "Delivered invoice",
      [TositeTila.AVATTULASKU]: "Opened invoice",
      [TositeTila.MUISTUTETTU]: "Reminded",
    },
  };
  return tekstit[kieli]?.[tila] ?? tekstit["fi"]?.[tila] ?? `Tila ${tila}`;
}

/** Onko tosite kierrossa (kiertotilassa) */
export function onkoKierrossa(tila: TositeTila): boolean {
  return tila >= TositeTila.SAAPUNUT && tila < TositeTila.LUONNOS;
}

/** Onko tosite muokattavissa */
export function onkoMuokattavissa(tila: TositeTila): boolean {
  return (
    tila === TositeTila.LUONNOS ||
    tila === TositeTila.MALLIPOHJA ||
    tila === TositeTila.VALMISLASKU
  );
}

/** TositeVienti — kirjanpitovienti (accounting entry line) */
export const VientiAvain = {
  ID: "id",
  PVM: "pvm",
  TILI: "tili",
  DEBET: "debet",
  KREDIT: "kredit",
  SELITE: "selite",
  ALVKOODI: "alvkoodi",
  ALVPROSENTTI: "alvprosentti",
  KOHDENNUS: "kohdennus",
  ERA: "era",
  KUMPPANI: "kumppani",
  TYYPPI: "tyyppi",
  TOSITE: "tosite",
  JAKSO_ALKAA: "jaksoalkaa",
  JAKSO_PAATTYY: "jaksopaattyy",
} as const;

/** Viennin tyyppi */
export const VientiTyyppi = {
  KIRJAUS: 1,
  ALVKIRJAUS: 3,
  OSTO: 100,
  MYYNTI: 200,
  SUORITUS: 300,
} as const;

export type VientiTyyppi = (typeof VientiTyyppi)[keyof typeof VientiTyyppi];

/** Tosite domain object (TypeScript) */
export interface TositeData {
  id?: number;
  pvm: string; // ISO date "YYYY-MM-DD"
  tyyppi: number;
  tila: TositeTila;
  tunniste?: number;
  otsikko?: string;
  kumppani?: number | undefined;
  kumppaniNimi?: string | undefined;
  lisatiedot?: string;
  alv?: Record<string, unknown>;
  sarja?: string;
  laskupvm?: string;
  erapvm?: string;
  viite?: string;
  kierto?: number;
  huomio?: boolean;
  kommentti?: string;
  maventaid?: string;
  viennit?: VientiData[];
  liitteet?: LiiteData[];
}

export interface VientiData {
  id?: number;
  pvm?: string;
  tili: number;
  debet?: bigint;
  kredit?: bigint;
  selite?: string;
  alvkoodi?: number;
  alvprosentti?: number;
  kohdennus?: number;
  era?: { id?: number; pvm?: string };
  kumppani?: number;
  tyyppi?: VientiTyyppi;
}

export interface LiiteData {
  id?: number;
  nimi?: string;
  sha?: string;
  storageKey?: string;
  sivuja?: number;
}
