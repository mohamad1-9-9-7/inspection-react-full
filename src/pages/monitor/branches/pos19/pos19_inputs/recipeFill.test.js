import { findRecipe, recipeRawRows } from "./recipeFill";
jest.mock("../../../../../config/api", () => ({ __esModule: true, default: "" }));

const list = [
  { id: "1", code: "SAUCE", name: "Garlic Sauce - KG", uom: "KG", yieldQty: 2,
    lines: [{ code: "G1", name: "Garlic", uom: "KG", qty: 0.5 }, { code: "O1", name: "Corn Oil", uom: "L", qty: 1.5 }] },
  { id: "2", code: "PLATE", name: "Chicken Plate", uom: "PLATE", yieldQty: 1,
    lines: [
      { code: "C1", name: "Chicken", uom: "KG", qty: 0.3 },
      { code: "SAUCE", name: "Garlic Sauce - KG", uom: "KG", qty: 0.1 },
      { code: "61001", name: "Container box", uom: "PC", qty: 1 },
    ] },
  { id: "3", code: "OLD", name: "Old", uom: "KG", yieldQty: 1, disabled: true, lines: [] },
];

test("finds by code, then by name, ignores disabled", () => {
  expect(findRecipe(list, "sauce", "")?.id).toBe("1");
  expect(findRecipe(list, "", "chicken  plate")?.id).toBe("2");
  expect(findRecipe(list, "OLD", "")).toBeNull();
});

test("weight recipe scales by batches", () => {
  const rows = recipeRawRows(list[0], list, 4); // 2 batches
  expect(rows.find((r) => r.code === "G1")).toMatchObject({ weight: "1", pct: "25" });
  expect(rows.find((r) => r.code === "O1")).toMatchObject({ weight: "3", pct: "75" });
});

test("plate recipe: sub-recipe exploded, packaging dropped, weight by share", () => {
  const rows = recipeRawRows(list[1], list, 4);
  expect(rows.map((r) => r.code).sort()).toEqual(["C1", "G1", "O1"]);
  const total = rows.reduce((s, r) => s + Number(r.weight), 0);
  expect(total).toBeCloseTo(4, 2);
  expect(rows.find((r) => r.code === "C1").pct).toBe("75");
});

test("no weight → nothing", () => {
  expect(recipeRawRows(list[0], list, "")).toEqual([]);
});
