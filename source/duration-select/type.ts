export interface DurationSelectProperties {
  label: string;
  /** Minutes, as text (the select's value). */
  value: string;
  onChange: (value: string) => void;
  /** A duration to offer besides the usual ones (the configuration's slot length). */
  minutes: number;
  disabled?: boolean;
}
