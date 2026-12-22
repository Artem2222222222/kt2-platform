/** Склейка классов: маленький помощник вместо отдельной библиотеки. */
export function cx(...values: (string | false | null | undefined)[]): string {
  return values.filter((value): value is string => Boolean(value)).join(' ');
}
