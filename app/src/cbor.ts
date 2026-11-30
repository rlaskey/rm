// CBOR — RFC 8949 (https://www.rfc-editor.org/rfc/rfc8949.html).
// Types for the CBOR data model, using the RFC's vocabulary: every data item
// starts with an "initial byte" (major type + additional information), and
// the "head" is the initial byte plus any argument bytes.

// RFC 8949 Section 3.1, Table 1: the major type occupies the high 3 bits of
// the initial byte of every data item.
export const MajorType = {
  UnsignedInteger: 0, // argument is the value N
  NegativeInteger: 1, // argument is N, value is -1-N
  ByteString: 2, // content: N bytes
  TextString: 3, // content: N bytes of UTF-8 text
  Array: 4, // content: N data items
  Map: 5, // content: 2N data items (key/value pairs)
  Tag: 6, // argument is the tag number, content: 1 data item
  SimpleAndFloat: 7, // simple values and floats; see readSimpleAndFloat
} as const;
export type MajorType = (typeof MajorType)[keyof typeof MajorType];

// RFC 8949 Section 3.1: additional information value 31 marks an
// indefinite-length item (major types 2-5) or the "break" stop code 0xFF
// (major type 7).
export type AdditionalInformation31 = "31";

// RFC 8949 Section 3.3, Table 3: major type 7 simple values 20-23 are
// false/true/null/undefined; 25/26/27 are half/single/double-precision
// floats, decoded to plain JS numbers.
export type SupportedMajorType7 = boolean | null | undefined | number;

export type SupportedArraysCBOR = SupportedCBOR[];
export type SupportedMapsCBOR = Map<number | string, SupportedCBOR>;
export type SupportedCBOR =
  | SupportedArraysCBOR
  | SupportedMapsCBOR
  | number
  | bigint
  | Uint8Array
  | ArrayBuffer
  | string
  | object
  | SupportedMajorType7;
