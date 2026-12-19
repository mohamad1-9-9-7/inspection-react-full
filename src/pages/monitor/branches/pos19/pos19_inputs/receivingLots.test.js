import { buildLotIndex, fillLotDates, lotsFor, toYMD } from "./receivingLots";

const rows = [
  { payload: { reportDate: "2026-12-01", entries: [
    { itemCode: "G1", foodItem: "Garlic", productionDate: "2026-11-20", expiryDate: "2026-12-05", supplier: "A", invoiceNo: "1" },
  ] } },
  { payload: { reportDate: "2026-12-10", entries: [
    { itemCode: "G1", foodItem: "Garlic", productionDate: "2026-12-08", expiryDate: "2027-01-08", supplier: "B", invoiceNo: "2" },
    { itemCode: "", foodItem: "Fresh Parsley", productionDate: "09/12/2026", expiryDate: "16/12/2026" },
  ] } },
  { payload: { reportDate: "2026-12-25", entries: [
    { itemCode: "G1", foodItem: "Garlic", productionDate: "2026-12-24", expiryDate: "2027-02-01" },
  ] } },
];
const idx = buildLotIndex(rows);

test("dates normalise", () => {
  expect(toYMD("3/12/2026")).toBe("2026-12-03");
  expect(toYMD("2026-12-03T10:00")).toBe("2026-12-03");
});

test("newest non-expired lot received by the log date wins", () => {
  const lots = lotsFor(idx, "g1", "", "2026-12-19");
  expect(lots.map((l) => l.prod)).toEqual(["2026-12-08", "2026-11-20"]); // 25 Dec not yet received; expired last
});

test("falls back to the name and fills only rows without a lot", () => {
  const inputs = [
    { rawCode: "", rawName: "fresh  parsley" },
    { rawCode: "X9", rawName: "Unknown" },
    { rawCode: "G1", rawName: "Garlic", recvKey: "kept", origProdDate: "2026-01-01" },
  ];
  const out = fillLotDates(inputs, idx, "2026-12-19");
  expect(out[0]).toMatchObject({ origProdDate: "2026-12-09", origExpDate: "2026-12-16" });
  expect(out[1].recvKey).toBeUndefined();
  expect(out[2].origProdDate).toBe("2026-01-01");
});
