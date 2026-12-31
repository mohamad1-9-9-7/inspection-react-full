// The export capture: options go to html2canvas unchanged, so the copy keeps the iOS look.
import html2canvas from "html2canvas";
import html2canvasPlain from "./html2canvasPlain";

jest.mock("html2canvas", () => jest.fn(() => Promise.resolve({ canvas: true })));

beforeEach(() => {
  html2canvas.mockClear();
});

test("the export is captured with the caller's options, and no look is forced on the copy", async () => {
  await html2canvasPlain({}, { scale: 2 });
  const [, options] = html2canvas.mock.calls[0];
  expect(options).toEqual({ scale: 2 });
});

test("a caller's own onclone still runs, with the copy it is given", async () => {
  const userOnClone = jest.fn();
  await html2canvasPlain({}, { onclone: userOnClone });
  const doc = { documentElement: document.createElement("html") };
  doc.documentElement.setAttribute("data-theme", "ios");
  const ref = {};
  html2canvas.mock.calls[0][1].onclone(doc, ref);
  expect(doc.documentElement.getAttribute("data-theme")).toBe("ios");
  expect(userOnClone).toHaveBeenCalledWith(doc, ref);
});
