// src/companies/exaltis/hse/hseHubCard.js
// The HSE card on the EXALTIS home grid: one card that opens the HSE hub.
// Its Arabic description is registered here, before the manifest reads it.
import { lazy } from "react";
import { addArabic } from "../reports/bilingual";

addArabic({
  "Safety forms, logs and registers": "نماذج وسجلات ومتابعة السلامة والصحة",
});

export const HSE_HUB_CARD = {
  id: "hse",
  kind: "hub",
  label: "HSE",
  desc: "Safety forms, logs and registers",
  icon: "🦺",
  grad: "linear-gradient(135deg,#eab308,#ca8a04)",
  Hub: lazy(() => import("./HSEHub")),
};
