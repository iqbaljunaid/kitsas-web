import { describe, expect, it } from "vitest";
import { ibanValidi, viiteValidi, ytunnusValidi } from "../validators.js";

describe("IBAN-validaattori", () => {
  it("hyväksyy suomalaisen IBAN:in", () => {
    expect(ibanValidi("FI21 1234 5600 0007 85")).toBe(true);
    expect(ibanValidi("FI2112345600000785")).toBe(true);
  });

  it("hylkää virheellisen IBAN:in", () => {
    expect(ibanValidi("FI21 1234 5600 0007 86")).toBe(false); // väärä tarkaste
    expect(ibanValidi("FI1234")).toBe(false); // liian lyhyt
  });
});

describe("Viite-validaattori", () => {
  // Testitapaukset portattuna viitetesti.cpp:stä
  it("hyväksyy oikean viitteen", () => {
    // Lasketaan tarkaste: "12345" -> tarkaste
    // Käyttäen 7-3-1 painotusta oikealta
    // 5*7 + 4*3 + 3*1 + 2*7 + 1*3 = 35+12+3+14+3 = 67 -> 10 - (67%10) = 3
    expect(viiteValidi("123453")).toBe(true);
  });

  it("hylkää väärän tarkasteen", () => {
    expect(viiteValidi("123454")).toBe(false);
  });

  it("hyväksyy RF-viitteen", () => {
    // RF-viite: modulo 97 = 1
    expect(viiteValidi("RF18 5390 0754 7034")).toBe(true);
  });

  it("hylkää liian lyhyen viitteen", () => {
    expect(viiteValidi("12")).toBe(false);
  });
});

describe("Y-tunnus-validaattori", () => {
  it("hyväksyy oikean Y-tunnuksen", () => {
    expect(ytunnusValidi("0737546-2")).toBe(true); // Oy Aava Ab
  });

  it("hylkää väärän tarkasteen", () => {
    expect(ytunnusValidi("0737546-3")).toBe(false);
  });

  it("hylkää väärän muodon", () => {
    expect(ytunnusValidi("123456-7")).toBe(false); // liian lyhyt
    expect(ytunnusValidi("abcdefg-1")).toBe(false);
  });
});
