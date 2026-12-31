// The export capture: the copy html2canvas draws is the plain light page, and a caller's own onclone still runs.
import html2canvas from "html2canvas";
import html2canvasPlain from "./html2canvasPlain";

jest.mock("html2canvas", () => jest.fn(() => Promise.resolve({ canvas: true })));

beforeEach(() => {
  html2canvas.mockClear();
});

function cloneOf(attrs) {
  const root = document.createElement("html");
  Object.entries(attrs).forEach(([name, value]) => root.setAttribute(name, value));
  return { documentElement: root };
}

test("the copy html2canvas draws is the plain light page, not the iOS look", async () => {
  const doc = cloneOf({ "data-theme": "ios" });
  await html2canvasPlain({}, { scale: 2 });
  const options = html2canvas.mock.calls[0][1];
  options.onclone(doc, null);
  expect(doc.documentElement.getAttribute("data-theme")).toBe("light");
  expect(options.scale).toBe(2);
});

test("a caller's own onclone still runs, on the same copy", async () => {
  const userOnClone = jest.fn();
  await html2canvasPlain({}, { onclone: userOnClone });
  const doc = cloneOf({ "data-theme": "ios" });
  const ref = {};
  html2canvas.mock.calls[0][1].onclone(doc, ref);
  expect(doc.documentElement.getAttribute("data-theme")).toBe("light");
  expect(userOnClone).toHaveBeenCalledWith(doc, ref);
});
