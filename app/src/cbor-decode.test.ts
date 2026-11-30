import { expect, test } from "bun:test";

import { cborDecode } from "./cbor-decode.ts";
import { cborEncode } from "./cbor-encode.ts";
import type { SupportedCBOR } from "./cbor.ts";

test("cborDecode(cosePublicKey)", () => {
  expect(
    cborDecode(
      Uint8Array.fromBase64(
        "pQECAyYgASFYIELcIOWWqzxEmIPqozLjy5LFHBB0GBGizXw2B136NIMcIlggJlEQ4VwQ5" +
          "kmqUFxcPsiEbTkqUJRk-LHnQNRw2d-RLkQ=",
        { alphabet: "base64url" },
      ),
    ),
  ).toEqual(
    new Map<number, number | Uint8Array>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [
        -2,
        Uint8Array.fromHex(
          "42dc20e596ab3c449883eaa332e3cb92c51c10741811a2cd7c36075dfa34831c",
        ),
      ],
      [
        -3,
        Uint8Array.fromHex(
          "265110e15c10e649aa505c5c3ec8846d392a509464f8b1e740d470d9df912e44",
        ),
      ],
    ]),
  );
});

test("cborDecode(nestedMap)", () => {
  expect(cborDecode(Uint8Array.fromHex("A26161F56162A0"))).toEqual(
    new Map<string, boolean | Map<number, number>>([
      ["a", true],
      ["b", new Map<number, number>()],
    ]),
  );
});

test("cborDecode(nestedArray)", () => {
  expect(cborDecode(Uint8Array.fromHex("840102F783030481F6"))).toEqual([
    1,
    2,
    undefined,
    [3, 4, [null]],
  ]);
});

test("cborDecode(float16/32/64)", () => {
  // 1.5 as half, single, and double precision
  expect(cborDecode(Uint8Array.fromHex("F93E00"))).toBe(1.5);
  expect(cborDecode(Uint8Array.fromHex("FA3FC00000"))).toBe(1.5);
  expect(cborDecode(Uint8Array.fromHex("FB3FF8000000000000"))).toBe(1.5);
});

test("cborDecode(cborEncode(float)) round-trips", () => {
  for (const f of [1.5, -1.5, 0.1, Math.PI, -33.8688197, 151.2092955]) {
    expect(cborDecode(cborEncode(f))).toBe(f);
  }
});

test("cborDecode(cborEncode(integer)) round-trips across argument widths", () => {
  // ai <= 26 decodes as number
  for (const v of [0, 23, 24, 255, 256, 65536]) {
    expect(cborDecode(cborEncode(v))).toBe(v);
  }
  // ai 27 (8-byte argument) decodes as bigint
  for (const v of [2n ** 32n, 2n ** 40n, -(2n ** 40n)]) {
    expect(cborDecode(cborEncode(v))).toBe(v);
  }
});

test("cborDecode(RFC 8949 Appendix A vectors)", () => {
  const vectors: [string, SupportedCBOR][] = [
    ["00", 0],
    ["17", 23],
    ["1818", 24],
    ["1903E8", 1000],
    ["1A000F4240", 1000000],
    ["1BFFFFFFFFFFFFFFFF", 18446744073709551615n],
    ["20", -1],
    ["3903E7", -1000],
    ["3BFFFFFFFFFFFFFFFF", -18446744073709551616n],
    ["F4", false],
    ["F5", true],
    ["F6", null],
    ["F7", undefined],
    ["F93E00", 1.5], // half-precision float
    ["FA47C35000", 100000], // single-precision float
    ["FB3FF199999999999A", 1.1], // double-precision float
    ["40", new Uint8Array(0)],
    ["6161", "a"],
    ["6449455446", "IETF"],
    ["83010203", [1, 2, 3]],
    ["A1616101", new Map<string, SupportedCBOR>([["a", 1]])],
    [
      "A26161016162820203",
      new Map<string, SupportedCBOR>([
        ["a", 1],
        ["b", [2, 3]],
      ]),
    ],
    // indefinite-length items (RFC 8949 Section 3.2), closed by "break" 0xFF
    ["9F010203FF", [1, 2, 3]], // (_ 1, 2, 3)
    ["7F657374726561646D696E67FF", "streaming"], // (_ "strea", "ming")
    ["5F42010243030405FF", Uint8Array.fromHex("0102030405")], // (_ h'0102', h'030405')
  ];
  for (const [hex, expected] of vectors) {
    expect(cborDecode(Uint8Array.fromHex(hex))).toEqual(expected);
  }
});

test("cborDecode rejects malformed input (RFC 8949 well-formedness)", () => {
  expect(() => cborDecode(Uint8Array.fromHex("FF"))).toThrow(); // lone "break"
  expect(() => cborDecode(Uint8Array.fromHex("0000"))).toThrow(); // trailing bytes
  expect(() => cborDecode(Uint8Array.fromHex("1C"))).toThrow(); // reserved ai 28
  expect(() => cborDecode(Uint8Array.fromHex("58"))).toThrow(); // truncated argument
  expect(() => cborDecode(Uint8Array.fromHex("62616"))).toThrow(); // truncated content
  expect(() => cborDecode(Uint8Array.fromHex("9F01FF02"))).toThrow(); // trailing after indefinite array
});
