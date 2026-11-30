// CBOR encoder — RFC 8949 (https://www.rfc-editor.org/rfc/rfc8949.html).
// Pure TypeScript, no platform APIs beyond TextEncoder/DataView, so this
// runs identically on the server (Bun) and in the browser.

import { asUint8Array, joinUint8Arrays } from "./bytes.ts";
import {
  MajorType,
  type SupportedArraysCBOR,
  type SupportedCBOR,
  type SupportedMapsCBOR,
} from "./cbor.ts";

// RFC 8949 Section 3.1: the head of a data item is its initial byte (major
// type + additional information) followed, for additional information
// 24..27, by the argument in 1, 2, 4, or 8 big-endian bytes.
const encodeHead = (
  majorType: number,
  argument: number | bigint,
): Uint8Array => {
  if (argument < 24) {
    return Uint8Array.of((majorType << 5) + Number(argument));
  }
  if (argument < 2 ** 8) {
    const result = new Uint8Array(2);
    result[0] = (majorType << 5) + 24;
    new DataView(result.buffer).setUint8(1, Number(argument));
    return result;
  }
  if (argument < 2 ** 16) {
    const result = new Uint8Array(3);
    result[0] = (majorType << 5) + 25;
    new DataView(result.buffer).setUint16(1, Number(argument));
    return result;
  }
  if (argument < 2 ** 32) {
    const result = new Uint8Array(5);
    result[0] = (majorType << 5) + 26;
    new DataView(result.buffer).setUint32(1, Number(argument));
    return result;
  }
  if (argument < 2 ** 64) {
    const result = new Uint8Array(9);
    result[0] = (majorType << 5) + 27;
    new DataView(result.buffer).setBigUint64(1, BigInt(argument));
    return result;
  }

  throw new RangeError("Argument does not fit in 64 bits.");
};

// Major type 0: the argument is the unsigned integer itself.
// Major type 1: the data item's value is -1 - argument.
const encodeInteger = (input: number | bigint): Uint8Array => {
  if (input < 0) {
    const argument = typeof input === "bigint" ? -1n - input : -1 - input;
    return encodeHead(MajorType.NegativeInteger, argument);
  }

  return encodeHead(MajorType.UnsignedInteger, input);
};

// Major type 2: byte string — head with the content length, then content.
const encodeByteString = (input: Uint8Array | ArrayBuffer): Uint8Array =>
  joinUint8Arrays([
    encodeHead(MajorType.ByteString, input.byteLength),
    asUint8Array(input),
  ]);

// Major type 3: text string — head with the UTF-8 length, then UTF-8 bytes.
const encodeTextString = (input: string): Uint8Array => {
  const content = new TextEncoder().encode(input);
  return joinUint8Arrays([
    encodeHead(MajorType.TextString, content.byteLength),
    content,
  ]);
};

// Major type 4: array — head with the item count, then the items.
const encodeArray = (input: SupportedArraysCBOR): Uint8Array =>
  joinUint8Arrays([
    encodeHead(MajorType.Array, input.length),
    ...input.map(cborEncode),
  ]);

// Major type 5: map — head with the key/value pair count, then the pairs.
const encodeMap = (input: SupportedMapsCBOR): Uint8Array => {
  const parts: Uint8Array[] = [encodeHead(MajorType.Map, input.size)];
  input.forEach((value, key) => {
    parts.push(cborEncode(key), cborEncode(value));
  });
  return joinUint8Arrays(parts);
};

// Plain JS objects encode as maps with text-string keys.
const encodeObject = (input: object): Uint8Array => {
  const parts: Uint8Array[] = [
    encodeHead(MajorType.Map, Object.keys(input).length),
  ];
  for (const [key, value] of Object.entries(input)) {
    parts.push(cborEncode(key), cborEncode(value));
  }
  return joinUint8Arrays(parts);
};

// Major type 7: simple values (RFC 8949 Section 3.3, Table 3). Only the
// assigned simple values 20-23 (false/true/null/undefined) are produced.
const encodeSimpleValue = (additionalInformation: 20 | 21 | 22 | 23) =>
  Uint8Array.of((MajorType.SimpleAndFloat << 5) + additionalInformation);

// RFC 8949 Section 3.3 with Section 4.2.1 (preferred serialization): encode a
// float in the shortest form — half, then single, then double precision —
// that preserves the value exactly.
const encodeFloat = (input: number): Uint8Array => {
  const halfBuffer = new ArrayBuffer(2);
  new Float16Array(halfBuffer)[0] = input;
  if (new Float16Array(halfBuffer)[0] === input) {
    const result = new Uint8Array(3);
    result[0] = (MajorType.SimpleAndFloat << 5) + 25; // half-precision float
    // Float16Array stores the bits in platform (little-endian) order; CBOR
    // wants big-endian, so read native and write big-endian.
    new DataView(result.buffer).setUint16(
      1,
      new DataView(halfBuffer).getUint16(0, true),
    );
    return result;
  }
  if (Math.fround(input) === input) {
    const result = new Uint8Array(5);
    result[0] = (MajorType.SimpleAndFloat << 5) + 26; // single-precision float
    new DataView(result.buffer).setFloat32(1, input);
    return result;
  }
  const result = new Uint8Array(9);
  result[0] = (MajorType.SimpleAndFloat << 5) + 27; // double-precision float
  new DataView(result.buffer).setFloat64(1, input);
  return result;
};

const encodeNumber = (input: number): Uint8Array => {
  return Number.isInteger(input) ? encodeInteger(input) : encodeFloat(input);
};

export const cborEncode = (input: SupportedCBOR): Uint8Array => {
  switch (typeof input) {
    case "number":
      return encodeNumber(input);
    case "bigint":
      return encodeInteger(input);
    case "string":
      return encodeTextString(input);
    case "boolean":
      return input ? encodeSimpleValue(21) : encodeSimpleValue(20);
    case "object":
      if (input === null) return encodeSimpleValue(22);
      if (Array.isArray(input)) return encodeArray(input);
      if (input instanceof Map) return encodeMap(input);
      if (input instanceof Uint8Array || input instanceof ArrayBuffer)
        return encodeByteString(input);
      return encodeObject(input);
    case "undefined":
      return encodeSimpleValue(23);
  }

  throw new Error("Unsupported input type.");
};

export const cborResponse = (input: SupportedCBOR): Response =>
  new Response(cborEncode(input) as BufferSource, {
    headers: { "Content-Type": "application/cbor" },
  });

export const cborRequestInit = (
  input: SupportedCBOR,
  method: string = "POST",
): RequestInit => {
  return {
    method,
    headers: { "Content-Type": "application/cbor" },
    body: cborEncode(input) as BufferSource,
  };
};
