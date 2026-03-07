/**
 * Käyttöoikeudet — port of YhteysModel::Oikeus (yhteysmodel.h)
 * Bittimaski-vakiot kirjanpidon käyttöoikeuksille.
 */
export const Oikeus = {
    TOSITE_SELAUS: 1n,
    TOSITE_LUONNOS: 2n,
    TOSITE_MUOKKAUS: 4n,
    TOSITE_KOMMENTTI: 524288n,
    TOSITE: 524295n,
    LASKU_SELAUS: 8n,
    LASKU_LAATIMINEN: 16n,
    LASKU_LAHETTAMINEN: 32n,
    TUOTTEET: 32768n,
    RYHMAT: 65536n,
    LASKU: 98416n,
    KIERTO_LISAAMINEN: 64n,
    KIERTO_TARKASTAMINEN: 128n,
    KIERTO_HYVAKSYMINEN: 256n,
    KIERTO_SELAAMINEN: 262144n,
    MAKSETTAVAKSI: 8388608n,
    MAKSETTAVAT: 16777216n,
    KIERTO: 25428416n,
    ALV_ILMOITUS: 512n,
    BUDJETTI: 1024n,
    TILINPAATOS: 2048n,
    TYOKALUT: 3584n,
    RAPORTIT: 131072n,
    LISAOSA_ASETUKSET: 3145728n,
    LISAOSA_KAYTTO: 2097152n,
    PERUSASETUKSET: 4194304n,
    ASETUKSET: 4198400n,
    KPHALLINTA: 7344128n,
    KAYTTOOIKEUDET: 8192n,
    OMISTAJA: 16384n,
    KIRJANPITAJA: 134193151n,
    HALLINTA: 0n,
};
/** Tarkista onko oikeus myönnetty */
export function onkoOikeutta(myonnetyt, oikeus) {
    return (myonnetyt & oikeus) === oikeus;
}
/** Palauta oikeudet JSON-tokenista */
export function oikeudetTokenista(oikeudetStr) {
    return BigInt(oikeudetStr);
}
