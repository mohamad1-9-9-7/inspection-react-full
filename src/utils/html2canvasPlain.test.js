// The export capture: every export is light. The copy html2canvas makes of a dark page is
// turned light before it is drawn; the caller's other options and its own onclone still apply.
import html2canvas from "html2canvas";
import html2canvasPlain from "./html2canvasPlain";

jest.mock("html2canvas", () => jest.fn(() => Promise.resolve({ canvas: true })));

const CARD = '<div id="card" style="background: #ffffff; border-radius: 16px;">Report</div>';

beforeEach(() => {
  html2canvas.mockClear();
  document.documentElement.removeAttribute("data-theme");
  document.body.innerHTML = "";
});

test("the caller's options reach html2canvas, and an onclone is always given", async () => {
  await html2canvasPlain({}, { scale: 2 });
  const [, options] = html2canvas.mock.calls[0];
  expect(options.scale).toBe(2);
  expect(typeof options.onclone).toBe("function");
});

test("an export of a dark page is drawn light", async () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = CARD;
  await html2canvasPlain({}, {});
  const card = document.getElementById("card");
  html2canvas.mock.calls[0][1].onclone(document, card);
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(card.getAttribute("data-ios")).toBe("c");
  expect(card.hasAttribute("data-ios-glass")).toBe(true);
});

test("an export of a light page is left as it is", async () => {
  document.documentElement.setAttribute("data-theme", "light");
  document.body.innerHTML = '<div id="card" data-ios="c">Report</div>';
  await html2canvasPlain({}, {});
  html2canvas.mock.calls[0][1].onclone(document, document.getElementById("card"));
  expect(document.documentElement.getAttribute("data-theme")).toBe("light");
  expect(document.getElementById("card").getAttribute("data-ios")).toBe("c");
});

test("a caller's own onclone runs after the copy is light, with the copy it is given", async () => {
  document.documentElement.setAttribute("data-theme", "dark");
  document.body.innerHTML = CARD;
  let themeSeen = null;
  const userOnClone = jest.fn((doc) => {
    themeSeen = doc.documentElement.getAttribute("data-theme");
  });
  await html2canvasPlain({}, { onclone: userOnClone });
  const card = document.getElementById("card");
  html2canvas.mock.calls[0][1].onclone(document, card);
  expect(themeSeen).toBe("light");
  expect(userOnClone).toHaveBeenCalledWith(document, card);
});
