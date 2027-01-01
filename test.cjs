const barcode = require("jsbarcode");
const { Code128Reader, BitArray } = require("@zxing/library");
const assert = require("node:assert/strict");
for (const digits of [
  "0",
  "12345678",
  "5P55D1234567",
  "001ZB00999",
  "12939393939",
  "001234567890",
  "00001234567890123456",
]) {
  const out = {};
  barcode(out, digits, { format: "CODE128" });
  const modules =
    "0".repeat(14) + out.encodings.map((e) => e.data).join("") + "0".repeat(14);
  const row = new BitArray(modules.length);
  for (let i = 0; i < modules.length; i++) if (modules[i] === "1") row.set(i);
  assert.equal(new Code128Reader().decodeRow(0, row).getText(), digits);
}
