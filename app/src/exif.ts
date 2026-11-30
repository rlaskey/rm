// single source of truth for field order: field i in the identify output
// line corresponds to EXIF_KEYS[i], so this must stay an ordered array.
export const EXIF_KEYS = [
  "DateTimeOriginal",
  "OffsetTimeOriginal",
  "DateTimeDigitized",
  "GPSLatitude",
  "GPSLatitudeRef",
  "GPSLongitude",
  "GPSLongitudeRef",
] as const;

export const EXIF_IDENTIFY_FORMAT =
  EXIF_KEYS.map((key) => `%[EXIF:${key}]`).join("|") + "\n";

type RawExif = Partial<Record<(typeof EXIF_KEYS)[number], string>>;

export const identifyLineToRawExif = (line: string): RawExif => {
  const exif: RawExif = {};
  line
    .split("\n")[0]
    .split("|")
    .forEach((value, i) => {
      const v = value.trim();
      const key = EXIF_KEYS[i];
      if (key && v) exif[key] = v;
    });
  return exif;
};

export type ExifColumns = {
  created: bigint | null;
  lat: number | null;
  lng: number | null;
};

// "YYYY:MM:DD HH:MM:SS" -> epoch seconds assuming UTC
const dateTimeToUTCEpoch = (value: string): number | null => {
  const m = value.match(/^(\d{4}):(\d{2}):(\d{2}) (\d{2}):(\d{2}):(\d{2})/);
  if (!m) return null;
  const ms = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return Number.isNaN(ms) ? null : ms / 1000;
};

// "+HH:MM" / "-HH:MM" -> offset in seconds east of UTC; absent -> 0 (treat as UTC)
const offsetToSeconds = (value: string | undefined): number => {
  const m = value?.match(/^([+-])(\d{2}):(\d{2})$/);
  if (!m) return 0;
  const seconds = +m[2] * 3600 + +m[3] * 60;
  return m[1] === "-" ? -seconds : seconds;
};

// "18/1,23/1,1695/100" (DMS rationals) or "18.3880417" (decimal) + ref -> signed decimal degrees
const coordToDecimal = (
  value: string,
  ref: string | undefined,
): number | null => {
  let dec: number;
  if (value.includes(",")) {
    const parts = value.split(",").map((p) => p.trim());
    if (parts.length !== 3) return null;
    const nums = parts.map((p) => {
      const [a, b] = p.split("/");
      const n = Number(a);
      const d = Number(b);
      return Number.isFinite(n) && Number.isFinite(d) && d !== 0 ? n / d : NaN;
    });
    if (nums.some((n) => !Number.isFinite(n))) return null;
    dec = nums[0] + nums[1] / 60 + nums[2] / 3600;
  } else {
    dec = Number(value);
    if (!Number.isFinite(dec)) return null;
  }
  if (ref === "S" || ref === "W") return -Math.abs(dec);
  return Math.abs(dec);
};

export const rawExifToColumns = (exif: RawExif): ExifColumns => {
  const wall = exif.DateTimeOriginal ?? exif.DateTimeDigitized;
  const wallEpoch = wall ? dateTimeToUTCEpoch(wall) : null;
  const created =
    wallEpoch === null
      ? null
      : BigInt(
          Math.floor(wallEpoch - offsetToSeconds(exif.OffsetTimeOriginal)),
        );

  const latRaw = exif.GPSLatitude;
  const lngRaw = exif.GPSLongitude;
  const lat = latRaw ? coordToDecimal(latRaw, exif.GPSLatitudeRef) : null;
  const lng = lngRaw ? coordToDecimal(lngRaw, exif.GPSLongitudeRef) : null;

  return {
    created,
    lat: lat !== null && Math.abs(lat) <= 90 ? lat : null,
    lng: lng !== null && Math.abs(lng) <= 180 ? lng : null,
  };
};
