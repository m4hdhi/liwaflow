"use client";

import Image from "next/image";
import { Droplet, Gauge, Radio, Sprout, Waves, Wrench } from "lucide-react";
import { useState } from "react";

const hotspots = [
  { label: "Water source", title: "Source, tank and pump", x: 8.7, y: 48, Icon: Droplet, text: "A source supplies the storage tank. The pump moves water into the main line. Tank levels and pump state give context to changes downstream." },
  { label: "Flow", title: "Flow meter", x: 21, y: 72.5, Icon: Waves, text: "The meter tracks water passing through the line. LiwaFlow could compare flow with the same zone’s historical baseline to help prioritize inspections." },
  { label: "Pressure", title: "Pipe pressure sensor", x: 59, y: 59, Icon: Gauge, text: "Pressure readings help explain a change in flow. Higher flow with lower pressure can flag a possible problem for a worker to investigate." },
  { label: "Soil", title: "Soil probe", x: 33.8, y: 58, Icon: Sprout, text: "Measurements of moisture, temperature and electrical conductivity provide context about soil conditions. Field observations and calibration help interpret the readings." },
  { label: "Gateway", title: "Connectivity gateway", x: 84.6, y: 28.7, Icon: Radio, text: "A compatible gateway can pass device messages to a network server and telemetry platform. The connection depends on device protocol and site coverage." },
  { label: "Worker", title: "Field technician", x: 69, y: 51, Icon: Wrench, text: "A worker can report a leak, measure it at the fitting, repair it and repeat the measurement under comparable conditions, even without sensors." },
];

export function FarmDiagram() {
  const [selected, setSelected] = useState(0);
  const { Icon, title, text } = hotspots[selected];

  return (
    <div className="diagram">
      <div className="diagram-canvas">
        <Image src="/images/3d/water-farm.webp" alt="3D model of a fictional date farm: storage tank and pump house, palm rows with drip lines, sensor posts, a gateway mast and a worker at a leaking joint" width={1440} height={814} sizes="(max-width: 960px) 100vw, 890px" />
        {hotspots.map(({ label, x, y, Icon }, index) => <button type="button" key={label} className="hotspot"
          style={{ left: `${x}%`, top: `${y}%` }} aria-label={label} aria-pressed={index === selected}
          aria-controls="hotspot-detail" onClick={() => setSelected(index)}><Icon size={17} /></button>)}
      </div>
      <div className="diagram-detail" id="hotspot-detail" aria-live="polite">
        <span className="equipment-icon"><Icon size={24} /></span>
        <div><h3>{title}</h3><p>{text}</p></div>
      </div>
      <div className="diagram-footer"><span>Tap a circle to see each part.</span><span>3D model of a fictional farm · Conceptual illustration</span></div>
    </div>
  );
}
