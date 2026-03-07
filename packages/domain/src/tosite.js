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
};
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
};
/** Tositteen virhebittimaski — port of Tosite::Virheet */
export const TositeVirhe = {
    PVMPUUTTUU: 0b1,
    PVMLUKITTU: 0b10,
    PVMALV: 0b100,
    EITASMAA: 0b1000,
    TILIPUUTTUU: 0b100000,
    EIAVOINTAKUTTA: 0b1000000,
    EITASMAAPVM: 0b10000000,
};
/** Tositteen tilan tekstikuvaus */
export function tositeTilaTeksti(tila, kieli = "fi") {
    const tekstit = {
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
export function onkoKierrossa(tila) {
    return tila >= TositeTila.SAAPUNUT && tila < TositeTila.LUONNOS;
}
/** Onko tosite muokattavissa */
export function onkoMuokattavissa(tila) {
    return (tila === TositeTila.LUONNOS ||
        tila === TositeTila.MALLIPOHJA ||
        tila === TositeTila.VALMISLASKU);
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
};
/** Viennin tyyppi */
export const VientiTyyppi = {
    KIRJAUS: 1,
    ALVKIRJAUS: 3,
    OSTO: 100,
    MYYNTI: 200,
    SUORITUS: 300,
};
