/**
 * Euro — rahamäärä sentteinä (bigint). Ei koskaan float.
 * Port of kitsas/model/euro.h
 */
export class Euro {
    sentit;
    static Zero = new Euro(0n);
    constructor(sentit) {
        this.sentit = sentit;
    }
    plus(toinen) {
        return new Euro(this.sentit + toinen.sentit);
    }
    miinus(toinen) {
        return new Euro(this.sentit - toinen.sentit);
    }
    /** Kertolasku desimaaliluvulla — pyöristetään lähimpään senttiin */
    kertaa(kerroin) {
        return new Euro(BigInt(Math.round(Number(this.sentit) * kerroin)));
    }
    negatiivinen() {
        return new Euro(-this.sentit);
    }
    onkoNolla() {
        return this.sentit === 0n;
    }
    onkoPositiivinen() {
        return this.sentit > 0n;
    }
    onkoNegatiivinen() {
        return this.sentit < 0n;
    }
    /** Palauttaa eurot sentteinä (bigint) — käytetään tietokannassa */
    sentteina() {
        return this.sentit;
    }
    /** Palauttaa eurot desimaalilukuna — VAIN näyttämistä varten */
    euroina() {
        return Number(this.sentit) / 100;
    }
    /** Muotoiltu merkkijono: "1 234,56 €" */
    muotoiltu(kieli = "fi") {
        return new Intl.NumberFormat(kieli, {
            style: "currency",
            currency: "EUR",
        }).format(this.euroina());
    }
    toString() {
        return this.muotoiltu();
    }
    equals(toinen) {
        return this.sentit === toinen.sentit;
    }
    /** Luo Euro-olio senteistä (bigint tai number) */
    static sentista(sentit) {
        return new Euro(typeof sentit === "bigint" ? sentit : BigInt(sentit));
    }
    /** Luo Euro-olio euroista (desimaaliluku) — pyöristää lähimpään senttiin */
    static euroista(eurot) {
        return new Euro(BigInt(Math.round(eurot * 100)));
    }
    /** Luo Euro-olio merkkijonosta "1234.56" tai "1234,56" */
    static merkkijonosta(s) {
        const normalized = s.replace(",", ".").replace(/\s/g, "");
        const parsed = parseFloat(normalized);
        if (isNaN(parsed))
            return Euro.Zero;
        return Euro.euroista(parsed);
    }
}
