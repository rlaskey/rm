export const zeroPad = (input: number) => String(input).padStart(2, "0");

export const dateToLocal = (date: Date) => {
  if (!date) return "";

  return (
    date.getFullYear() +
    "-" +
    zeroPad(date.getMonth() + 1) +
    "-" +
    zeroPad(date.getDate()) +
    "T" +
    zeroPad(date.getHours()) +
    ":" +
    zeroPad(date.getMinutes())
  );
};

export const epochSecondsToLocal = (seconds: bigint): string =>
  seconds < 0n ? "" : dateToLocal(new Date(Number(seconds) * 1000));

export const epochSecondsToUTC = (seconds: bigint): string =>
  seconds < 0n
    ? ""
    : new Date(Number(seconds) * 1000).toISOString().slice(0, 19) + "Z";
