// src/pages/monitor/branches/pos19/_shared/kitchenUnits.js
// The Al Warqa Kitchen units that carry their own QR sticker (one sticker per
// bain-marie / grill / oven …). The phone screen for a unit is
//   /monitor/pos19-quick/<kind>/<unit>
// and the stickers are printed from the QR bar above the sheet (PhoneQrPanel).

export const KITCHEN_UNITS = {
  "hot-holding": { title: "Hot Holding", icon: "♨️", tab: "hotHoldingTemp", units: ["Bain-marie 1", "Bain-marie 2", "Hot Cabinet"] },
  cooking: { title: "Cooking", icon: "🔥", tab: "cookingTemperature", units: ["Grill", "Oven", "Deep Fryer", "Stove"] },
};

/** Sheet tab → its unit kind ("hotHoldingTemp" → "hot-holding"). */
export const unitKindOfTab = (tab) => Object.keys(KITCHEN_UNITS).find((k) => KITCHEN_UNITS[k].tab === tab) || "";

/** The phone screen of one unit. */
export const unitPath = (kind, unit) => `/monitor/pos19-quick/${kind}/${encodeURIComponent(unit)}`;
