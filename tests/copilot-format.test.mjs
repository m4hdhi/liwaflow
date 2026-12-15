import assert from "node:assert/strict";
import { test } from "node:test";
import { parseCopilotText, parseInline } from "../lib/copilot-format.ts";

test("bold and inline code become marked parts, not asterisks", () => {
  assert.deepEqual(parseInline("**Check Zone C first.** Its flow is `33.5 L/min`."), [
    { text: "Check Zone C first.", bold: true },
    { text: " Its flow is " },
    { text: "33.5 L/min", code: true },
    { text: "." },
  ]);
});

test("an unfinished bold marker while streaming stays as text", () => {
  assert.deepEqual(parseInline("**Check Zone"), [{ text: "**Check Zone" }]);
});

test("lines of one paragraph keep their line breaks", () => {
  assert.deepEqual(parseCopilotText("Zone A · Medjool\nFlow 33.7 L/min"), [
    { type: "paragraph", lines: [[{ text: "Zone A · Medjool" }], [{ text: "Flow 33.7 L/min" }]] },
  ]);
});

test("bullet lists, headings and rules", () => {
  const blocks = parseCopilotText("## After C\n- **Zone E:** low moisture\n* Zone G: rising EC\n\n---\nDone.");
  assert.deepEqual(blocks.map(block => block.type), ["heading", "list", "paragraph"]);
  assert.equal(blocks[1].ordered, false);
  assert.deepEqual(blocks[1].items[0], [{ text: "Zone E:", bold: true }, { text: " low moisture" }]);
  assert.equal(blocks[1].items.length, 2);
});

test("numbered lists stay one list across blank lines and keep their start", () => {
  const blocks = parseCopilotText("On site:\n1. Check the pump.\n\n2. Look at J-04.\n3. Measure the leak.");
  assert.equal(blocks.length, 2);
  assert.deepEqual(blocks[1], {
    type: "list", ordered: true, start: 1,
    items: [[{ text: "Check the pump." }], [{ text: "Look at J-04." }], [{ text: "Measure the leak." }]],
  });
  assert.equal(parseCopilotText("4. Fourth\n5. Fifth")[0].start, 4);
});

test("an indented line continues the previous list item", () => {
  const [list] = parseCopilotText("- Zone H: no data\n  for 400 min");
  assert.deepEqual(list.items, [[{ text: "Zone H: no data" }, { text: " " }, { text: "for 400 min" }]]);
});

test("markup in model output stays plain text", () => {
  assert.deepEqual(parseCopilotText("<img src=x onerror=alert(1)>"), [
    { type: "paragraph", lines: [[{ text: "<img src=x onerror=alert(1)>" }]] },
  ]);
});
