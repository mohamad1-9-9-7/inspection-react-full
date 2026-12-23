// The EXALTIS HSE pages must not carry Al Mawashi files, names or wording.
const fs = require("fs");
const path = require("path");

test("no file in the EXALTIS HSE folder mentions Al Mawashi", () => {
  const dir = path.join(__dirname, "..", "hse");
  const files = fs.readdirSync(dir).filter((f) => /\.jsx?$/.test(f));
  expect(files.length).toBeGreaterThanOrEqual(9);
  const offenders = files.filter((f) => /mawashi|المواشي/i.test(fs.readFileSync(path.join(dir, f), "utf8")));
  expect(offenders).toEqual([]);
});
