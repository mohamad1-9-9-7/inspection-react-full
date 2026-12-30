// src/utils/dateMath.js
// Calendar arithmetic that does not drift on month ends.
//
// `setMonth(getMonth() + n)` rolls a day that does not exist in the target
// month into the next month: 31 Jan + 1 month became 3 Mar (Feb has no 31st).
// For a validity, expiry or due date that pushes the date days late, which
// overstates how long a calibration, certificate or licence stays valid.
// addMonthsClamped keeps the day of month and clamps it to the last day of the
// target month (31 Jan + 1 → 28 Feb, 31 Aug − 2 → 30 Jun).

/** A new Date `months` calendar months from `date` (local time, day clamped). */
export function addMonthsClamped(date, months) {
  const d = new Date(date);
  const day = d.getDate();
  d.setDate(1); // move off the 31st before changing the month, so nothing rolls over
  d.setMonth(d.getMonth() + months);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate();
  d.setDate(Math.min(day, lastDay));
  return d;
}
