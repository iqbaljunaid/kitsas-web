/**
 * titoParser — suomalainen pankkitiliote-parseri (TITO-formaatti)
 *
 * TITO (Tiliote tietokoneohjelmia varten) on Suomen pankkien käyttämä
 * vakiomuotoinen tilioteformaatti. Tietueet ovat 80 merkkiä leveitä.
 *
 * Tietuerakenne:
 *   T00 — Nauhaotsaketietue (aineiston alku)
 *   T10 — Tapahtumatietue (maksu/veloitus)
 *   T11 — Laskunumerotietue (viitenumero)
 *   T99 — Nauhanloppumerkkitietue
 *
 * CSV-formaatti (varaformaatti): date;amount;description;reference
 */

export interface TitoTapahtuma {
  pvm: string;          // ISO date YYYY-MM-DD
  arkistotunnus: string;
  summa: number;        // sentissä, positiivinen = tulo, negatiivinen = meno
  kuvaus: string;
  viite?: string | undefined;
}

export interface TitoTulos {
  iban?: string | undefined;
  alkupvm?: string | undefined;
  loppupvm?: string | undefined;
  tapahtumat: TitoTapahtuma[];
  virheet: string[];
}

/** Muuta YYMMDD → YYYY-MM-DD */
function yymmddToIso(s: string): string {
  const yy = s.slice(0, 2);
  const mm = s.slice(2, 4);
  const dd = s.slice(4, 6);
  const vuosi = parseInt(yy, 10) < 50 ? `20${yy}` : `19${yy}`;
  return `${vuosi}-${mm}-${dd}`;
}

/** Parsii TITO-muotoisen tilioteaineiston */
export function parseTito(sisalto: string): TitoTulos {
  const rivit = sisalto.split(/\r?\n/);
  const tulos: TitoTulos = { tapahtumat: [], virheet: [] };
  let nykyinenTapahtuma: Partial<TitoTapahtuma> | null = null;

  for (const rivi of rivit) {
    if (rivi.length < 3) continue;
    const tyyppi = rivi.slice(0, 3);

    if (tyyppi === "T00") {
      // Aineiston otsikkotietue — tilinumero polussa 14-27
      const ibanStr = rivi.slice(13, 27).trim();
      if (ibanStr) tulos.iban = ibanStr;
      const alkuStr = rivi.slice(27, 33).trim();
      const loppuStr = rivi.slice(33, 39).trim();
      if (alkuStr.length === 6) tulos.alkupvm = yymmddToIso(alkuStr);
      if (loppuStr.length === 6) tulos.loppupvm = yymmddToIso(loppuStr);
    } else if (tyyppi === "T10") {
      // Tallenna edellinen tapahtuma
      if (nykyinenTapahtuma?.pvm) {
        tulos.tapahtumat.push(nykyinenTapahtuma as TitoTapahtuma);
      }
      // Tapahtumapäivä: pos 4-9 (YYMMDD)
      const pvmStr = rivi.slice(3, 9).trim();
      const arkisto = rivi.slice(9, 18).trim();
      const merkkiPos = rivi.slice(29, 30);
      const summaStr = rivi.slice(18, 29).replace(/\s/g, "");

      let summa = parseInt(summaStr.replace(/\+|-/, ""), 10) || 0;
      // Negatiivinen = veloitus (meno)
      if (merkkiPos === "-" || summaStr.startsWith("-")) summa = -summa;

      const kuvaus = rivi.slice(52, 79).trim();

      nykyinenTapahtuma = {
        pvm: pvmStr.length === 6 ? yymmddToIso(pvmStr) : pvmStr,
        arkistotunnus: arkisto,
        summa,
        kuvaus,
      };
    } else if (tyyppi === "T11" && nykyinenTapahtuma) {
      // Viitenumerotietue
      const viite = rivi.slice(3, 23).trim();
      if (viite) nykyinenTapahtuma.viite = viite;
    }
  }

  // Lisää viimeinen tapahtuma
  if (nykyinenTapahtuma?.pvm) {
    tulos.tapahtumat.push(nykyinenTapahtuma as TitoTapahtuma);
  }

  return tulos;
}

/** Parsii CSV-muotoisen tiliotteen (date;amount;description;reference) */
export function parseCsvTiliote(sisalto: string): TitoTulos {
  const rivit = sisalto.split(/\r?\n/).filter((r) => r.trim());
  const tulos: TitoTulos = { tapahtumat: [], virheet: [] };

  // Ohita otsikkorivi jos se alkaa tekstillä
  const aloitus = rivit[0]?.match(/^\d{4}-\d{2}-\d{2}/) ? 0 : 1;

  for (let i = aloitus; i < rivit.length; i++) {
    const osat = rivit[i]!.split(/[;,\t]/);
    if (osat.length < 3) continue;

    const pvm = osat[0]!.trim();
    const summaStr = osat[1]!.trim().replace(",", ".");
    const kuvaus = osat[2]!.trim().replace(/^"|"$/g, "");
    const viite = osat[3]?.trim().replace(/^"|"$/g, "");

    const summaEur = parseFloat(summaStr);
    if (isNaN(summaEur)) {
      tulos.virheet.push(`Rivi ${i + 1}: virheellinen summa "${summaStr}"`);
      continue;
    }

    tulos.tapahtumat.push({
      pvm,
      arkistotunnus: String(i),
      summa: Math.round(summaEur * 100),
      kuvaus,
      viite: viite !== "" && viite != null ? viite : undefined,
    });
  }

  return tulos;
}
