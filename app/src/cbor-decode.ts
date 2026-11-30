// CBOR decoder — RFC 8949 (https://www.rfc-editor.org/rfc/rfc8949.html).
// Pure TypeScript, no platform APIs beyond TextDecoder/DataView, so this
// runs identically on the server (Bun) and in the browser.
//
// Performance/memory notes: decoding walks the input with a cursor over a
// single DataView (no per-item allocations for heads/arguments); definite-
// length byte strings are zero-copy views into the input buffer (call
// .slice() on them if you need an independent copy, since .buffer would
// otherwise expose the whole input); indefinite-length strings are
// accumulated chunk-wise and joined once (bytes) or streamed through one
// TextDecoder (text).

import { asUint8Array, joinUint8Arrays } from "./bytes.ts";
import {
  type AdditionalInformation31,
  MajorType,
  type SupportedArraysCBOR,
  type SupportedCBOR,
  type SupportedMajorType7,
  type SupportedMapsCBOR,
} from "./cbor.ts";

class Decoder {
  private readonly view: DataView;
  private offset = 0;

  constructor(private readonly bytes: Uint8Array) {
    this.view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  get remaining(): number {
    return this.bytes.byteLength - this.offset;
  }

  // RFC 8949 Section 3.1: the initial byte of a data item is its major type
  // (high 3 bits) plus additional information (low 5 bits).
  private readInitialByte(): [number, number | AdditionalInformation31] {
    if (this.remaining < 1) {
      throw new Error("Not well-formed: truncated initial byte.");
    }
    const initialByte = this.bytes[this.offset++];
    const majorType = initialByte >> 5;
    const additionalInformation = initialByte & 0b11111;
    if (additionalInformation >= 28 && additionalInformation <= 30) {
      // RFC 8949 Section 3.3, Table 3: 28-30 are reserved, not well-formed.
      throw new Error("Not well-formed: reserved additional information.");
    }
    return [
      majorType,
      additionalInformation === 31 ? "31" : additionalInformation,
    ];
  }

  // RFC 8949 Section 3.1: the argument is the additional information itself
  // for values 0..23, or the following 1, 2, 4, or 8 big-endian bytes for
  // additional information 24..27. Used for integer values and lengths,
  // where the result may legitimately be a bigint (8-byte argument).
  private readArgument(additionalInformation: number): number | bigint {
    if (additionalInformation <= 23) return additionalInformation;
    // RFC 8949 Section 3.1: ai 24..27 mean a 1, 2, 4, or 8-byte argument.
    switch (additionalInformation) {
      case 24:
        return this.readArgumentUint(1);
      case 25:
        return this.readArgumentUint(2);
      case 26:
        return this.readArgumentUint(4);
      default:
        return this.readArgumentUint(8);
    }
  }

  // Read an unsigned integer argument of the given byte width. This is the
  // one place that knows the width mapping: 1/2/4-byte arguments fit in a
  // JS number; only the 8-byte argument is a bigint. Overloads let each
  // caller get the precise type for its width.
  private readArgumentUint(length: 1): number;
  private readArgumentUint(length: 2): number;
  private readArgumentUint(length: 4): number;
  private readArgumentUint(length: 8): bigint;
  private readArgumentUint(length: 1 | 2 | 4 | 8): number | bigint {
    if (this.remaining < length) {
      throw new Error("Not well-formed: truncated argument.");
    }

    let value: number | bigint;
    switch (length) {
      case 1:
        value = this.view.getUint8(this.offset);
        break;
      case 2:
        value = this.view.getUint16(this.offset);
        break;
      case 4:
        value = this.view.getUint32(this.offset);
        break;
      case 8:
        value = this.view.getBigUint64(this.offset);
        break;
      default:
        throw new Error(`Unreachable: argument length ${length}.`);
    }

    this.offset += length;
    return value;
  }

  // RFC 8949 Section 3.2.1: the "break" stop code is 0xFF (major type 7,
  // additional information 31). It is not itself a data item.
  private peekBreak(): boolean {
    return this.remaining >= 1 && this.bytes[this.offset] === 0xff;
  }

  private readBreak(): void {
    if (!this.peekBreak()) {
      throw new Error('Not well-formed: expected "break" stop code.');
    }

    this.offset++;
  }

  private readContent(length: number | bigint): Uint8Array {
    if (typeof length === "bigint") {
      throw new Error("Not supported: 64-bit string length.");
    }

    if (this.remaining < length) {
      throw new Error("Not well-formed: truncated content.");
    }

    // Zero-copy view into the input buffer.
    const content = this.bytes.subarray(this.offset, this.offset + length);

    this.offset += length;

    return content;
  }

  // Major type 2: byte string.
  private readByteString(
    additionalInformation: number | AdditionalInformation31,
  ): Uint8Array {
    if (additionalInformation === "31") {
      // RFC 8949 Section 3.2.3: indefinite-length byte string — a sequence of
      // definite-length byte strings, closed by the "break" stop code.
      const chunks: Uint8Array[] = [];
      while (!this.peekBreak()) {
        const [majorType, ai] = this.readInitialByte();
        if (majorType !== MajorType.ByteString || ai === "31") {
          throw new Error(
            "Not well-formed: indefinite-length byte string chunk must be a definite-length byte string.",
          );
        }
        chunks.push(this.readContent(this.readArgument(ai)));
      }

      this.readBreak();

      return joinUint8Arrays(chunks);
    }

    return this.readContent(this.readArgument(additionalInformation));
  }

  // Major type 3: text string.
  private readTextString(
    additionalInformation: number | AdditionalInformation31,
  ): string {
    if (additionalInformation === "31") {
      // RFC 8949 Section 3.2.3: indefinite-length text string — definite-
      // length text string chunks, streamed through one TextDecoder.
      const decoder = new TextDecoder();
      let result = "";
      while (!this.peekBreak()) {
        const [majorType, ai] = this.readInitialByte();
        if (majorType !== MajorType.TextString || ai === "31") {
          throw new Error(
            "Not well-formed: indefinite-length text string chunk must be a definite-length text string.",
          );
        }
        result += decoder.decode(this.readContent(this.readArgument(ai)), {
          stream: true,
        });
      }

      this.readBreak();

      return result + decoder.decode();
    }

    return new TextDecoder().decode(
      this.readContent(this.readArgument(additionalInformation)),
    );
  }

  // Major type 4: array — N items, or items until "break" if indefinite.
  private readArray(
    additionalInformation: number | AdditionalInformation31,
  ): SupportedArraysCBOR {
    const result: SupportedArraysCBOR = [];
    if (additionalInformation === "31") {
      while (!this.peekBreak()) result.push(this.readDataItem());
      this.readBreak();
      return result;
    }
    const count = this.readArgument(additionalInformation);
    if (typeof count === "bigint") {
      throw new Error("Not supported: 64-bit array length.");
    }
    for (let i = 0; i < count; i++) result.push(this.readDataItem());
    return result;
  }

  // Major type 5: map — 2N items (key/value pairs), or pairs until "break".
  private readMap(
    additionalInformation: number | AdditionalInformation31,
  ): SupportedMapsCBOR {
    const result = new Map();
    if (additionalInformation === "31") {
      while (!this.peekBreak()) {
        const key = this.readDataItem();
        if (this.peekBreak()) {
          // RFC 8949 Section 3.2.1: "break" in place of a value is not
          // well-formed.
          throw new Error(
            'Not well-formed: "break" stop code after a map key.',
          );
        }

        result.set(key, this.readDataItem());
      }

      this.readBreak();

      return result;
    }

    const count = this.readArgument(additionalInformation);
    if (typeof count === "bigint") {
      throw new Error("Not supported: 64-bit map length.");
    }

    for (let i = 0; i < count; i++) {
      const key = this.readDataItem();
      result.set(key, this.readDataItem());
    }

    return result;
  }

  // Major type 7: simple values and floats (RFC 8949 Section 3.3, Table 3).
  private readSimpleAndFloat(
    additionalInformation: number | AdditionalInformation31,
  ): SupportedMajorType7 {
    if (additionalInformation === "31") {
      // A "break" stop code where a data item is expected is not well-formed
      // (RFC 8949 Section 3.2.1).
      throw new Error('Not well-formed: unexpected "break" stop code.');
    }

    switch (additionalInformation) {
      case 20:
        return false;
      case 21:
        return true;
      case 22:
        return null;
      case 23:
        return undefined;
      case 25:
        return bitsToFloat16(this.readArgumentUint(2));
      case 26:
        return bitsToFloat32(this.readArgumentUint(4));
      case 27:
        return bitsToFloat64(this.readArgumentUint(8));

      default:
        throw new Error(
          `Not supported: simple value ${additionalInformation}.`,
        );
    }
  }

  readDataItem(): SupportedCBOR {
    const [majorType, additionalInformation] = this.readInitialByte();

    switch (majorType) {
      case MajorType.UnsignedInteger: {
        if (additionalInformation === "31") {
          throw new Error(
            "Not well-formed: indefinite-length unsigned integer.",
          );
        }
        return this.readArgument(additionalInformation);
      }
      case MajorType.NegativeInteger: {
        if (additionalInformation === "31") {
          throw new Error(
            "Not well-formed: indefinite-length negative integer.",
          );
        }
        const argument = this.readArgument(additionalInformation);
        return typeof argument === "bigint" ? -1n - argument : -1 - argument;
      }
      case MajorType.ByteString:
        return this.readByteString(additionalInformation);
      case MajorType.TextString:
        return this.readTextString(additionalInformation);
      case MajorType.Array:
        return this.readArray(additionalInformation);
      case MajorType.Map:
        return this.readMap(additionalInformation);
      case MajorType.Tag:
        throw new Error("Not supported: major type 6 (tag).");
      case MajorType.SimpleAndFloat:
        return this.readSimpleAndFloat(additionalInformation);
      default:
        throw new Error(`Not well-formed: major type ${majorType}.`);
    }
  }
}

// RFC 8949 Section 3.3, Table 3: a float's argument bytes are its IEEE 754
// bit pattern. JS has no API to set "raw bits" (DataView only has typed
// getters/setters), so we reinterpret by aliasing the same bytes through an
// integer view and a float view. Both views use the platform's byte order,
// so the endianness cancels out.

const bitsToFloat16 = (bits: number): number => {
  const buffer = new ArrayBuffer(2);
  new Uint16Array(buffer)[0] = bits;
  return new Float16Array(buffer)[0];
};

const bitsToFloat32 = (bits: number): number => {
  const buffer = new ArrayBuffer(4);
  new Uint32Array(buffer)[0] = bits;
  return new Float32Array(buffer)[0];
};

const bitsToFloat64 = (bits: bigint): number => {
  const buffer = new ArrayBuffer(8);
  new BigUint64Array(buffer)[0] = bits;
  return new Float64Array(buffer)[0];
};

export const cborDecode = (input: Uint8Array | ArrayBuffer): SupportedCBOR => {
  const decoder = new Decoder(asUint8Array(input));
  const result = decoder.readDataItem();
  // RFC 8949 Section 3: bytes remaining after the outermost data item mean
  // the encoding is not a single well-formed CBOR item.
  if (decoder.remaining > 0) {
    throw new Error("Not well-formed: trailing bytes after the data item.");
  }

  return result;
};
