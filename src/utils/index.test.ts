import {describe, expect, it} from 'vitest';
import {dateFormatter} from './index';

const iso = '2024-11-01T09:30:00Z';

describe('dateFormatter', () => {
    describe('formatting', () => {
        it('formats a date with an unambiguous month name', () => {
            expect(dateFormatter(iso, {locale: 'en-GB'})).toBe('1 Nov 2024');
            expect(dateFormatter(iso, {locale: 'en-US'})).toBe('Nov 1, 2024');
        });

        it('adds the time when withTime is set', () => {
            expect(dateFormatter(iso, {locale: 'en-GB', withTime: true})).toMatch(/^1 Nov 2024,? 09:30:00$/);
        });

        it('accepts Date objects and timestamps', () => {
            expect(dateFormatter(new Date(iso), {locale: 'en-GB'})).toBe('1 Nov 2024');
            expect(dateFormatter(Date.parse(iso), {locale: 'en-GB'})).toBe('1 Nov 2024');
        });

        it('uses the runtime locale when none is given', () => {
            expect(dateFormatter(iso)).not.toBe('');
        });
    });

    describe('invalid input', () => {
        it.each(['', 'not a date', '2024-13-45'])('returns an empty string for %j', (value) => {
            expect(dateFormatter(value)).toBe('');
        });

        it('returns an empty string for an invalid Date, NaN, null and undefined', () => {
            expect(dateFormatter(new Date('nope'))).toBe('');
            expect(dateFormatter(NaN)).toBe('');
            expect(dateFormatter(null)).toBe('');
            expect(dateFormatter(undefined)).toBe('');
        });
    });

    describe('time zone', () => {
        const lateUtc = '2024-11-01T23:30:00Z';

        it('defaults to UTC so output does not depend on the machine', () => {
            expect(dateFormatter(lateUtc, {locale: 'en-GB'})).toBe('1 Nov 2024');
            expect(dateFormatter(lateUtc, {locale: 'en-GB', withTime: true})).toMatch(/23:30:00$/);
        });

        it('converts to the requested time zone, including the date', () => {
            expect(dateFormatter(lateUtc, {locale: 'en-GB', timeZone: 'Africa/Nairobi'})).toBe('2 Nov 2024');
            expect(dateFormatter(iso, {locale: 'en-GB', timeZone: 'Africa/Nairobi', withTime: true}))
                .toMatch(/^1 Nov 2024,? 12:30:00$/);
            expect(dateFormatter(lateUtc, {locale: 'en-GB', timeZone: 'America/Los_Angeles'})).toBe('1 Nov 2024');
        });
    });
});
