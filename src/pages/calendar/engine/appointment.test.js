// src/pages/calendar/engine/appointment.test.js
import { movedPayload, newAppointmentPayload } from "./appointment";

describe("saved visit payloads", () => {
  test("a new visit trims its title, keeps the branch and sets the reminder moment", () => {
    const p = newAppointmentPayload({ date: "2026-12-26", time: "09:00", remindMinutes: "30", title: "  Visit  ", branch: "POS 6" });
    expect(p).toMatchObject({
      date: "2026-12-26",
      reportDate: "2026-12-26",
      title: "Visit",
      branch: "POS 6",
      remindMinutes: 30,
      done: false,
      notifiedAt: "",
    });
    expect(p.remindAt).toBe(new Date(2026, 11, 26, 8, 30).toISOString());
  });

  test("a visit without a time has no reminder moment", () => {
    expect(newAppointmentPayload({ date: "2026-12-26", time: "", remindMinutes: 30 }).remindAt).toBe("");
  });

  test("moving a visit keeps its details and makes the reminder fire again", () => {
    const raw = {
      date: "2026-12-26",
      time: "09:00",
      remindMinutes: 30,
      inspector: "Sara",
      notifiedAt: "2026-12-26T04:30:00.000Z",
      title: "Visit",
    };
    const moved = movedPayload(raw, { date: "2026-12-28" });
    expect(moved).toMatchObject({ date: "2026-12-28", reportDate: "2026-12-28", inspector: "Sara", title: "Visit", notifiedAt: "" });
    expect(moved.remindAt).toBe(new Date(2026, 11, 28, 8, 30).toISOString());
  });

  test("reassigning moves the inspector too", () => {
    const raw = { date: "2026-12-26", time: "", remindMinutes: 0, inspector: "Sara" };
    expect(movedPayload(raw, { date: "2026-12-26", inspector: "Ali" }).inspector).toBe("Ali");
  });
});
