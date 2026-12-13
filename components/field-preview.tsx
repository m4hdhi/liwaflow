"use client";

import { Camera, ClipboardCheck, Droplets, MapPin } from "lucide-react";
import { useState } from "react";

const screens = [
  { label: "Today’s tasks", Icon: ClipboardCheck, title: "Inspect irrigation joint", detail: "Zone C · Joint J-04", items: ["Check the fitting during a scheduled cycle", "Record the local leak rate", "Confirm pump and valve settings"] },
  { label: "Report an issue", Icon: Camera, title: "Log a possible leak", detail: "Zone C · Joint J-04", items: ["Location selected", "Photo optional", "Manual measurement · 1.2 L/min"] },
  { label: "Verify repair", Icon: Droplets, title: "Measure the joint again", detail: "Zone C · Joint J-04", items: ["Before repair · 1.2 L/min", "Follow-up · 0.1 L/min", "Check comparable pressure and valve state"] },
];

export function FieldPreview() {
  const [selected, setSelected] = useState(0);
  const screen = screens[selected];

  return <div className="field-demo">
    <div className="phone" aria-live="polite">
      <div className="phone-camera" />
      <p className="eyebrow">Field Assistant · Preview</p>
      <h3>{screen.label}</h3>
      <div className="phone-task"><screen.Icon size={23} /><strong>{screen.title}</strong><small><MapPin size={13} /> {screen.detail}</small></div>
      <ul>{screen.items.map(item => <li key={item}>{item}</li>)}</ul>
      <p className="fine">Illustrative workflow</p>
    </div>
    <div className="field-tabs" role="group" aria-label="Field Assistant walkthrough">
      {screens.map(({ label, Icon }, index) => <button type="button" key={label} aria-pressed={selected === index} onClick={() => setSelected(index)}>
        <Icon size={19} />{label}
      </button>)}
    </div>
  </div>;
}
