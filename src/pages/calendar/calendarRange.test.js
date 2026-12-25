// src/pages/calendar/calendarRange.test.js
import { inMonthOf, monthDays, periodLabel, rangeFor, shiftAnchor, weekdayLabels } from "./calendarRange";

describe("which days each view shows", () => {
  test("the month view is six full Monday-first weeks", () => {
    const days = rangeFor("month", "2026-12-25");
    expect(days).toHaveLength(42);
    expect(days[0]).toBe("2026-11-30"); // the Monday before 1 Dec 2026
    expect(days[41]).toBe("2027-01-10");
  });

  test("the week starts on Monday", () => {
    const days = rangeFor("week", "2026-12-25");
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-12-21");
  });

  test("the day view and the agenda", () => {
    expect(rangeFor("day", "2026-12-25")).toEqual(["2026-12-25"]);
    expect(rangeFor("agenda", "2026-12-25")).toHaveLength(14);
  });

  test("the timeline shows every day of the month, leap years included", () => {
    expect(rangeFor("timeline", "2026-12-25")).toHaveLength(31);
    expect(monthDays("2028-02-10")).toHaveLength(29);
  });
});

describe("the arrows", () => {
  test("month steps cross the year", () => {
    expect(shiftAnchor("month", "2026-12-25", 1)).toBe("2027-01-01");
    expect(shiftAnchor("month", "2027-01-15", -1)).toBe("2026-12-01");
  });

  test("day, week and agenda steps", () => {
    expect(shiftAnchor("day", "2026-12-31", 1)).toBe("2027-01-01");
    expect(shiftAnchor("week", "2026-12-25", 1)).toBe("2027-01-01");
    expect(shiftAnchor("agenda", "2026-12-25", -1)).toBe("2026-12-11");
  });
});

describe("labels", () => {
  test("seven weekday names", () => {
    expect(weekdayLabels("en")).toHaveLength(7);
  });

  test("the period label names the month", () => {
    expect(periodLabel("month", "2026-12-25", "en")).toMatch(/2026/);
  });

  test("a day belongs to a month only when it shares the year and month", () => {
    expect(inMonthOf("2026-11-30", "2026-12-25")).toBe(false);
    expect(inMonthOf("2026-12-01", "2026-12-25")).toBe(true);
  });
});
