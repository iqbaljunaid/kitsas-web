import { describe, expect, it } from "vitest";
import { Euro } from "../euro.js";

describe("Euro", () => {
  it("luo nolla-euron", () => {
    expect(Euro.Zero.sentteina()).toBe(0n);
    expect(Euro.Zero.onkoNolla()).toBe(true);
  });

  it("sentista()", () => {
    expect(Euro.sentista(150n).euroina()).toBe(1.5);
    expect(Euro.sentista(100).euroina()).toBe(1.0);
  });

  it("euroista()", () => {
    expect(Euro.euroista(1.5).sentteina()).toBe(150n);
    expect(Euro.euroista(1.995).sentteina()).toBe(200n); // pyöristys
  });

  it("merkkijonosta()", () => {
    expect(Euro.merkkijonosta("1,50").sentteina()).toBe(150n);
    expect(Euro.merkkijonosta("1.50").sentteina()).toBe(150n);
    expect(Euro.merkkijonosta("invalid").sentteina()).toBe(0n);
  });

  it("plus()", () => {
    const a = Euro.euroista(1.5);
    const b = Euro.euroista(2.5);
    expect(a.plus(b).sentteina()).toBe(400n);
  });

  it("miinus()", () => {
    const a = Euro.euroista(5.0);
    const b = Euro.euroista(2.5);
    expect(a.miinus(b).sentteina()).toBe(250n);
  });

  it("kertaa()", () => {
    const a = Euro.euroista(100.0);
    expect(a.kertaa(0.255).sentteina()).toBe(2550n); // 25.5% ALV
  });

  it("negatiivinen()", () => {
    const a = Euro.euroista(1.5);
    expect(a.negatiivinen().sentteina()).toBe(-150n);
  });

  it("equals()", () => {
    expect(Euro.euroista(1.5).equals(Euro.sentista(150n))).toBe(true);
    expect(Euro.euroista(1.5).equals(Euro.euroista(1.6))).toBe(false);
  });

  it("ei käytä liukulukua suuren summan laskennassa", () => {
    // Tämä menisi pieleen floateilla: 0.1 + 0.2 != 0.3
    const a = Euro.merkkijonosta("0.1");
    const b = Euro.merkkijonosta("0.2");
    expect(a.plus(b).sentteina()).toBe(30n);
  });
});
