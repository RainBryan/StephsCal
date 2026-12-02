import { describe, expect, it } from "vitest";
import { countryForHolidayId, countryForRegion, countryHolidayId, HOLIDAY_COUNTRIES, holidayUrl, isReligiousHolidayId } from "./holidays";

describe("holiday calendars", () => {
  it("builds Google's public subscribe link", () => {
    expect(holidayUrl("en.usa")).toBe("https://calendar.google.com/calendar/ical/en.usa%23holiday%40group.v.calendar.google.com/public/basic.ics");
  });

  it("picks the country from the Windows region, falling back to the United States", () => {
    expect(countryForRegion("GB").name).toBe("United Kingdom");
    expect(countryForRegion("za").name).toBe("South Africa");
    expect(countryForRegion("SA").name).toBe("Saudi Arabia");
    expect(countryForRegion("ZZ").name).toBe("United States");
    expect(countryForRegion(null).code).toBe("US");
  });

  it("switches observances on and off and finds the country again", () => {
    const us = countryForRegion("US");
    expect(countryHolidayId(us, true)).toBe("en.usa");
    expect(countryHolidayId(us, false)).toBe("en.usa.official");
    expect(countryForHolidayId("en.usa")?.code).toBe("US");
    expect(countryForHolidayId("en.usa.official")?.code).toBe("US");
    expect(isReligiousHolidayId("en.judaism")).toBe(true);
    expect(isReligiousHolidayId("en.usa")).toBe(false);
  });

  it("has one entry per country code", () => {
    const codes = HOLIDAY_COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    expect(codes.every((c) => /^[A-Z]{2}$/.test(c))).toBe(true);
  });
});
