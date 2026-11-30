import { expect, test } from "bun:test";

import {
  EXIF_IDENTIFY_FORMAT,
  EXIF_KEYS,
  rawExifToColumns,
  identifyLineToRawExif,
} from "./exif.ts";

test("EXIF_IDENTIFY_FORMAT is derived from EXIF_KEYS in order", () => {
  expect(EXIF_IDENTIFY_FORMAT).toBe(
    EXIF_KEYS.map((key) => `%[EXIF:${key}]`).join("|") + "\n",
  );
  expect(EXIF_IDENTIFY_FORMAT).toBe(
    "%[EXIF:DateTimeOriginal]|%[EXIF:OffsetTimeOriginal]|%[EXIF:DateTimeDigitized]|%[EXIF:GPSLatitude]|%[EXIF:GPSLatitudeRef]|%[EXIF:GPSLongitude]|%[EXIF:GPSLongitudeRef]\n",
  );
});

test("identifyLineToExifMap keeps present keys only", () => {
  const line =
    "2026:03:24 07:25:49|-04:00||18/1,23/1,1695/100|N|65/1,45/1,2107/100|W\n";
  const exif = identifyLineToRawExif(line);
  expect(Object.keys(exif).length).toBe(EXIF_KEYS.length - 1); // DateTimeDigitized absent
  expect(exif.DateTimeOriginal).toBe("2026:03:24 07:25:49");
  expect(exif.OffsetTimeOriginal).toBe("-04:00");
  expect(exif.GPSLatitude).toBe("18/1,23/1,1695/100");
  expect(exif.GPSLatitudeRef).toBe("N");
  expect(exif.GPSLongitudeRef).toBe("W");
});

test("identifyLineToExifMap reads first line of multi-frame output", () => {
  const exif = identifyLineToRawExif("2026:03:24 07:25:49||||||\n||||||\n");
  expect(exif.DateTimeOriginal).toBe("2026:03:24 07:25:49");
  expect(Object.keys(exif).length).toBe(1);
});

test("exifMapToDerived: full example", () => {
  const d = rawExifToColumns(
    identifyLineToRawExif(
      "2026:03:24 07:25:49|-04:00||18/1,23/1,1695/100|N|65/1,45/1,2107/100|W\n",
    ),
  );
  // 2026-03-24 07:25:49 at -04:00 -> 2026-03-24T11:25:49Z
  expect(d.created).toBe(1774351549n);
  expect(d.lat).toBeCloseTo(18.3880417, 6);
  expect(d.lng).toBeCloseTo(-65.7558528, 6);
});

test("exifMapToDerived: no offset defaults to UTC", () => {
  const d = rawExifToColumns(
    identifyLineToRawExif("2026:03:24 07:25:49||||||\n"),
  );
  expect(d.created).toBe(1774337149n); // 2026-03-24T07:25:49Z
  expect(d.lat).toBeNull();
  expect(d.lng).toBeNull();
});

test("exifMapToDerived: empty EXIF yields nulls", () => {
  expect(rawExifToColumns(identifyLineToRawExif("||||||\n"))).toEqual({
    created: null,
    lat: null,
    lng: null,
  });
});

test("exifMapToDerived: DateTimeDigitized fallback", () => {
  const d = rawExifToColumns(
    identifyLineToRawExif("|+02:00|2020:01:02 03:04:05||||\n"),
  );
  // 2020-01-02 03:04:05 at +02:00 -> 2020-01-02T01:04:05Z
  expect(d.created).toBe(BigInt(Date.UTC(2020, 0, 2, 1, 4, 5) / 1000));
});

test("exifMapToDerived: decimal GPS with S/W refs", () => {
  const d = rawExifToColumns(
    identifyLineToRawExif("|||33.8688197|S|151.2092955|E\n"),
  );
  expect(d.lat).toBeCloseTo(-33.8688197, 6);
  expect(d.lng).toBeCloseTo(151.2092955, 6);
});

test("exifMapToDerived: out-of-range coords become null", () => {
  const d = rawExifToColumns(
    identifyLineToRawExif("|||95/1,0/1,0/1|N|200/1,0/1,0/1|E\n"),
  );
  expect(d.lat).toBeNull();
  expect(d.lng).toBeNull();
});
