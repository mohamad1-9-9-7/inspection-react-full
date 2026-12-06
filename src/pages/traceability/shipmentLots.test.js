import { computeLots, lotsOf, formatLotNo, parseLotQuery, shipmentNoOf } from "./shipmentLots";

const sample = (code, name, prod, exp) => ({ productCode: code, productName: name, slaughterDate: prod, expiryDate: exp });

describe("shipment lots", () => {
  test("same product with two expiry dates → two lots, kilos per lot", () => {
    const samples = [
      sample("20001", "LAMB", "2026-11-01", "2027-01-01"),
      sample("20001", "LAMB", "2026-11-01", "2027-01-01"),
      sample("20001", "LAMB", "2026-11-05", "2027-01-05"),
      sample("20002", "BEEF", "01/11/2026", "01/02/2027"),
    ];
    const lines = [
      { code: "20001", name: "LAMB", qty: "10", weight: "100", lotKey: "2026-11-01|2027-01-01" },
      { code: "20001", name: "LAMB", qty: "5", weight: "40.5", lotKey: "2026-11-05|2027-01-05" },
      { code: "20002", name: "BEEF", qty: "3", weight: "60" },
    ];
    const lots = computeLots(samples, lines);
    expect(lots.map((l) => l.seq)).toEqual([1, 2, 3]);
    expect(lots[0]).toMatchObject({ code: "20001", weight: 100, qty: 10, samples: [1, 2] });
    expect(lots[1]).toMatchObject({ expiryDate: "2027-01-05", weight: 40.5 });
    expect(lots[2]).toMatchObject({ code: "20002", prodDate: "2026-11-01", weight: 60 });
  });

  test("a line that does not say which lot leaves both lots unassigned", () => {
    const lots = computeLots(
      [sample("1", "A", "2026-01-01", "2026-02-01"), sample("1", "A", "2026-01-02", "2026-02-02")],
      [{ code: "1", name: "A", weight: "9" }]
    );
    expect(lots.every((l) => l.unassigned && l.weight === 0)).toBe(true);
  });

  test("lot numbers survive reordering and new lots get the next number", () => {
    const first = computeLots([sample("1", "A", "2026-01-01", "2026-02-01"), sample("2", "B", "2026-01-01", "2026-02-01")], []);
    const again = computeLots(
      [sample("3", "C", "2026-01-01", "2026-02-01"), sample("2", "B", "2026-01-01", "2026-02-01"), sample("1", "A", "2026-01-01", "2026-02-01")],
      [],
      first
    );
    const seqOf = (code) => again.find((l) => l.code === code).seq;
    expect([seqOf("1"), seqOf("2"), seqOf("3")]).toEqual([1, 2, 3]);
  });

  test("stored lots win over derived ones", () => {
    expect(lotsOf({ payload: { lots: [{ seq: 7 }], samples: [sample("1", "A", "", "")] } })).toEqual([{ seq: 7 }]);
  });

  test("numbers", () => {
    expect(formatLotNo("AM-SHP-000123", 2)).toBe("AM-SHP-000123-02");
    expect(parseLotQuery(" am-shp-000123-02 ")).toEqual({ shipmentNo: "AM-SHP-000123", seq: 2 });
    expect(parseLotQuery("SHP-123")).toEqual({ shipmentNo: "AM-SHP-000123", seq: null });
    expect(parseLotQuery("hello")).toBeNull();
    expect(shipmentNoOf({ payload: { refNo: "AM-SHP-000009" } })).toBe("AM-SHP-000009");
    expect(shipmentNoOf({ payload: { createdDate: "2026-12-06" } })).toBe("~SHP-2026-12-06");
  });
});
