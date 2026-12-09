import { headerLabels } from "./PhoneCards";

const thead = (html) => {
  const t = document.createElement("table");
  t.innerHTML = `<thead>${html}</thead>`;
  return t.tHead;
};

test("one header row → one label per column", () => {
  expect(headerLabels(thead("<tr><th>#</th><th>Item ⓘ</th><th>Temp</th></tr>"))).toEqual(["#", "Item", "Temp"]);
});

test("two-row header with colSpan / rowSpan joins group and column", () => {
  const h = thead(`
    <tr><th rowspan="2">SL</th><th colspan="2">8:00 AM</th><th colspan="2">2:00 PM</th><th rowspan="2">Clean</th></tr>
    <tr><th>Temp (°C)</th><th>Humidity (%)</th><th>Temp (°C)</th><th>Humidity (%)</th></tr>`);
  expect(headerLabels(h)).toEqual([
    "SL", "8:00 AM · Temp (°C)", "8:00 AM · Humidity (%)", "2:00 PM · Temp (°C)", "2:00 PM · Humidity (%)", "Clean",
  ]);
});

test("no thead → no labels", () => {
  expect(headerLabels(null)).toEqual([]);
});
