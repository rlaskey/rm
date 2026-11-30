import { expect, test } from "bun:test";

import { cborEncode } from "./cbor-encode.ts";
import type { SupportedCBOR } from "./cbor.ts";

test("cborEncode(cosePublicKey)", () => {
  const publicKey: Base64URLString =
    "pQECAyYgASFYIELcIOWWqzxEmIPqozLjy5LFHB" +
    "B0GBGizXw2B136NIMcIlggJlEQ4VwQ5kmqUFxcPsiEbTkqUJRk-LHnQNRw2d-RLkQ=";

  expect(
    cborEncode(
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
    ),
  ).toEqual(Uint8Array.fromBase64(publicKey, { alphabet: "base64url" }));
});

test("cborEncode(nestedMap)", () => {
  expect(
    cborEncode(
      new Map<string, boolean | Map<number, number>>([
        ["a", true],
        ["b", new Map<number, number>()],
      ]),
    ),
  ).toEqual(Uint8Array.fromHex("A26161F56162A0"));
});

test("cborEncode(nestedArray)", () => {
  expect(cborEncode([1, BigInt(2), undefined, [3, 4, [null]]])).toEqual(
    Uint8Array.fromHex("840102F783030481F6"),
  );
});

test("cborEncode(float) uses the shortest exact form (RFC 8949 Section 4.2.1)", () => {
  expect(cborEncode(1.5)).toEqual(Uint8Array.fromHex("F93E00")); // half
  expect(cborEncode(2 ** -25)).toEqual(Uint8Array.fromHex("FA33000000")); // single
  expect(cborEncode(1.1)).toEqual(Uint8Array.fromHex("FB3FF199999999999A")); // double
  // integers still encode as integers, not floats
  expect(cborEncode(2)).toEqual(Uint8Array.fromHex("02"));
});

test("cborEncode(RFC 8949 Appendix A vectors)", () => {
  const vectors: [SupportedCBOR, string][] = [
    [0, "00"],
    [23, "17"],
    [24, "1818"],
    [1000, "1903E8"],
    [1000000, "1A000F4240"],
    [18446744073709551615n, "1BFFFFFFFFFFFFFFFF"],
    [-1, "20"],
    [-1000, "3903E7"],
    [false, "F4"],
    [true, "F5"],
    [null, "F6"],
    [undefined, "F7"],
    [1.5, "F93E00"],
    [1.1, "FB3FF199999999999A"],
    ["a", "6161"],
    ["IETF", "6449455446"],
    [new Uint8Array(0), "40"],
    [[1, 2, 3], "83010203"],
    [new Map<string, SupportedCBOR>([["a", 1]]), "A1616101"],
    [
      new Map<string, SupportedCBOR>([
        ["a", 1],
        ["b", [2, 3]],
      ]),
      "A26161016162820203",
    ],
  ];
  for (const [value, hex] of vectors) {
    expect(cborEncode(value)).toEqual(Uint8Array.fromHex(hex));
  }
});
