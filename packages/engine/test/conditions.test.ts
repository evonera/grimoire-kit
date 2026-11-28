import { describe, expect, it } from "vitest";
import { evaluate } from "../src/conditions.ts";
import type { VarMap } from "../src/types.ts";

const vars: VarMap = { n: 5, flag: true, name: "alice" };

describe("evaluate — compare", () => {
  it("== true", () => expect(evaluate({ var: "n", op: "==", value: 5 }, vars)).toBe(true));
  it("== false", () => expect(evaluate({ var: "n", op: "==", value: 6 }, vars)).toBe(false));
  it("!= true", () => expect(evaluate({ var: "n", op: "!=", value: 6 }, vars)).toBe(true));
  it("> true", () => expect(evaluate({ var: "n", op: ">", value: 4 }, vars)).toBe(true));
  it("> false", () => expect(evaluate({ var: "n", op: ">", value: 5 }, vars)).toBe(false));
  it(">= equal", () => expect(evaluate({ var: "n", op: ">=", value: 5 }, vars)).toBe(true));
  it("< true", () => expect(evaluate({ var: "n", op: "<", value: 6 }, vars)).toBe(true));
  it("<= equal", () => expect(evaluate({ var: "n", op: "<=", value: 5 }, vars)).toBe(true));
  it("boolean ==", () => expect(evaluate({ var: "flag", op: "==", value: true }, vars)).toBe(true));
  it("string ==", () => expect(evaluate({ var: "name", op: "==", value: "alice" }, vars)).toBe(true));
  it("ordering on non-number is false", () =>
    expect(evaluate({ var: "name", op: ">", value: "z" }, vars)).toBe(false));
  it("unknown var is false", () =>
    expect(evaluate({ var: "missing", op: "==", value: 1 }, vars)).toBe(false));
});

describe("evaluate — composites", () => {
  it("all — both true", () =>
    expect(evaluate({ all: [{ var: "n", op: ">=", value: 5 }, { var: "flag", op: "==", value: true }] }, vars)).toBe(true));
  it("all — one false", () =>
    expect(evaluate({ all: [{ var: "n", op: ">", value: 5 }, { var: "flag", op: "==", value: true }] }, vars)).toBe(false));
  it("any — one true", () =>
    expect(evaluate({ any: [{ var: "n", op: ">", value: 99 }, { var: "flag", op: "==", value: true }] }, vars)).toBe(true));
  it("any — all false", () =>
    expect(evaluate({ any: [{ var: "n", op: ">", value: 99 }, { var: "flag", op: "==", value: false }] }, vars)).toBe(false));
  it("not", () =>
    expect(evaluate({ not: { var: "n", op: ">", value: 99 } }, vars)).toBe(true));
  it("nested not/all", () =>
    expect(evaluate({ not: { all: [{ var: "n", op: "==", value: 5 }, { var: "flag", op: "==", value: false }] } }, vars)).toBe(true));
});
