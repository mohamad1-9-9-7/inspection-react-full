// Dropdown options follow the account language (applyKitchenLang).
import { applyKitchenLang } from "./ReportHeader";

test("options switch to Arabic and back; values stay English", () => {
  document.body.innerHTML = `<div id="r"><select>
    <option>Yes</option>
    <option value="poultry">Poultry (≥82°C)</option>
    <option value="x">Unknown thing</option>
  </select></div>`;
  const root = document.getElementById("r");
  const ops = root.querySelectorAll("option");
  // React renders "Poultry" and " (≥82°C)" as two text nodes
  ops[1].textContent = "";
  ops[1].append(document.createTextNode("Poultry"), document.createTextNode(" (≥82°C)"));

  applyKitchenLang(root, "ar");
  expect(ops[0].textContent).toBe("نعم");
  expect(ops[0].value).toBe("Yes");
  expect(ops[1].textContent).toBe("دواجن (≥82°C)");
  expect(ops[1].value).toBe("poultry");
  expect(ops[2].textContent).toBe("Unknown thing");

  applyKitchenLang(root, "ar"); // running twice changes nothing
  expect(ops[1].textContent).toBe("دواجن (≥82°C)");

  applyKitchenLang(root, "en");
  expect(ops[0].textContent).toBe("Yes");
  expect(ops[1].textContent).toBe("Poultry (≥82°C)");
});
