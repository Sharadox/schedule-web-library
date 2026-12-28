"use client";
import { Select } from "@sharadox/interface-web-library/select";
import type { DurationSelectProperties } from "@sharadox/schedule-web-library/duration-select/type";

const USUAL = [30, 60, 90, 120, 180, 240, 360, 480];

/** "1 h 30 min", "45 min", "2 h". */
const label = (minutes: number) =>
  [minutes >= 60 ? `${Math.floor(minutes / 60)} h` : "", minutes % 60 ? `${minutes % 60} min` : ""]
    .filter(Boolean)
    .join(" ");

/**
 * A select of how long a visit lasts: the usual durations and the configuration's own, in hours and minutes.
 *
 * @example
 * <DurationSelect label="Duration" value={minutes} onChange={setMinutes} minutes={120} />
 */
export function DurationSelect({ label: text, value, onChange, minutes, disabled }: DurationSelectProperties) {
  const options = [...new Set([...USUAL, minutes])].sort((first, second) => first - second);
  return (
    <Select
      label={text}
      value={value}
      onChange={onChange}
      disabled={disabled}
      options={options.map((option) => ({ value: String(option), label: label(option) }))}
    />
  );
}
