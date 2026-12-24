// The export capture: the copy html2canvas draws is the plain light page, and a caller's own onclone still runs.
import html2canvas from "html2canvas";
import html2canvasPlain from "./html2canvasPlain";
import { GLASS_LOOK_ATTR } from "./theme";

jest.mock("html2canvas", () => jest.fn(() => Promise.resolve({ canvas: true })));

beforeEach(() => {
  html2canvas.mockClear();
});

function cloneOf(attrs) {
  const root = document.createElement("html");
  Object.entries(attrs).forEach(([name, value]) => root.setAttribute(name, value));
  return { documentElement: root };
}

test("the copy html2canvas draws loses the glass look and night mode", async () => {
  const doc = cloneOf({ "data-theme": "glass", [GLASS_LOOK_ATTR]: "crystal" });
  await html2canvasPlain({}, { scale: 2 });
  const options = html2canvas.mock.calls[0][1];
  options.onclone(doc, null);
  expect(doc.documentElement.getAttribute("data-theme")).toBe("light");
  expect(doc.documentElement.hasAttribute(GLASS_LOOK_ATTR)).toBe(false);
  expect(options.scale).toBe(2);
});

test("a caller's own onclone still runs, on the same copy", async () => {
  const userOnClone = jest.fn();
  await html2canvasPlain({}, { onclone: userOnClone });
  const doc = cloneOf({ "data-theme": "dark" });
  const ref = {};
  html2canvas.mock.calls[0][1].onclone(doc, ref);
  expect(doc.documentElement.getAttribute("data-theme")).toBe("light");
  expect(userOnClone).toHaveBeenCalledWith(doc, ref);
});
