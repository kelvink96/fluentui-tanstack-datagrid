export type DateFormatterOptions = {
    /** Include the time (hours, minutes, seconds). Defaults to `false`. */
    withTime?: boolean;
    /** BCP 47 locale tag, e.g. `en-GB`. Defaults to the runtime locale. */
    locale?: string;
    /** IANA time zone, e.g. `Africa/Nairobi`. Defaults to `UTC` so output is the same on every machine. */
    timeZone?: string;
};

/**
 * Format a date as readable, unambiguous text using `Intl.DateTimeFormat`,
 * e.g. `1 Nov 2024` (en-GB) or `Nov 1, 2024` (en-US).
 *
 * Returns an empty string when the input is not a valid date.
 * Throws a `RangeError` when `locale` or `timeZone` is not valid.
 */
export const dateFormatter = (
    value: string | number | Date | null | undefined,
    {withTime = false, locale, timeZone = 'UTC'}: DateFormatterOptions = {}
): string => {
    if (value === null || value === undefined || value === '') return '';

    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';

    return new Intl.DateTimeFormat(locale, {
        dateStyle: 'medium',
        timeStyle: withTime ? 'medium' : undefined,
        timeZone
    }).format(date);
};
