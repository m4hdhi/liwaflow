"use client";

import { Droplet, Gauge, Radio, Sprout, Waves, Wrench } from "lucide-react";
import { useState } from "react";

const hotspots = [
  { label: "Water source", title: "Source, tank and pump", x: 172, y: 216, Icon: Droplet, text: "A source supplies the storage tank. The pump moves water into the main line. Tank levels and pump state give context to changes downstream." },
  { label: "Flow", title: "Flow meter", x: 300, y: 264, Icon: Waves, text: "The meter tracks water passing through the line. LiwaFlow could compare flow with the same zone’s historical baseline to help prioritize inspections." },
  { label: "Pressure", title: "Pipe pressure sensor", x: 409, y: 307, Icon: Gauge, text: "Pressure readings help explain a change in flow. Higher flow with lower pressure can flag a possible problem for a worker to investigate." },
  { label: "Soil", title: "Soil probe", x: 519, y: 170, Icon: Sprout, text: "Measurements of moisture, temperature and electrical conductivity provide context about soil conditions. Field observations and calibration help interpret the readings." },
  { label: "Gateway", title: "Connectivity gateway", x: 665, y: 135, Icon: Radio, text: "A compatible gateway can pass device messages to a network server and telemetry platform. The connection depends on device protocol and site coverage." },
  { label: "Worker", title: "Field technician", x: 559, y: 332, Icon: Wrench, text: "A worker can report a leak, measure it at the fitting, repair it and repeat the measurement under comparable conditions, even without sensors." },
];

const palms = Array.from({ length: 48 }, (_, i) => {
  const row = Math.floor(i / 8);
  const column = i % 8;
  return { x: 288 + column * 47 - row * 24, y: 122 + column * 17 + row * 23, scale: 0.86 + ((i * 7) % 5) * 0.05 };
});

export function FarmDiagram() {
  const [selected, setSelected] = useState(0);
  const { Icon, title, text } = hotspots[selected];

  return (
    <div className="diagram">
      <div className="diagram-canvas">
        <svg viewBox="0 0 800 452" role="img" aria-labelledby="diagram-title">
          <title id="diagram-title">Conceptual plantation with water infrastructure, palm rows, field sensors and a worker</title>
          <defs>
            <pattern id="plot-grid" width="26" height="26" patternUnits="userSpaceOnUse"><path d="M26 0H0v26" fill="none" stroke="#496b65" strokeOpacity=".35" /></pattern>
            <g id="palm">
              <ellipse cx="8" cy="2" rx="19" ry="6" fill="#354634" opacity=".25" />
              <path d="M0 0q4-13 1-27" stroke="#8a6746" strokeWidth="4" fill="none" />
              <path d="M1-26q-12-13-24 0 12-4 24 0m0 0q-18-8-20 8 7-7 20-8m0 0q-5-18-15-17 8 5 15 17m0 0q7-17 16-15-9 7-16 15m0 0q15-12 24 0-13-3-24 0m0 0q18-6 19 9-8-8-19-9m0 0q10 3 8 14-4-9-8-14" fill="#386448" stroke="#426f50" strokeWidth="1" />
              <path d="M1-26q-9-10-17-7m17 7q11-9 18-5m-18 5q-2-11 3-15" stroke="#94a963" fill="none" strokeWidth="1.5" />
            </g>
          </defs>
          <rect width="800" height="452" fill="url(#plot-grid)" />
          <path d="m59 241 261-175 428 126-249 189v17L60 263Z" fill="#796a49" />
          <path d="M59 241 320 66l428 126-249 189Z" fill="#c1aa7e" stroke="#e5cb95" strokeWidth="2" />
          <path d="m182 231 148-137 359 106-153 135Z" fill="#a5ab73" stroke="#ded0a2" strokeWidth="4" />
          <path d="m207 207 356 107m-329-132 357 106m-329-131 356 105m-329-131 356 106m-329-131 355 106" stroke="#708457" strokeWidth="11" opacity=".65" />
          <path d="M146 237 522 355l118-103m-392 17 122-112m-67 129 121-112m-63 130 122-112m-63 129 122-112m-64 130 122-112" fill="none" stroke="#184c56" strokeWidth="7" strokeLinejoin="round" />
          <path d="M146 237 522 355l118-103m-392 17 122-112m-67 129 121-112m-63 130 122-112m-63 129 122-112m-64 130 122-112" fill="none" stroke="#7be4eb" strokeWidth="2.5" />
          {palms.map(({ x, y, scale }) => <use key={`${x}-${y}`} href="#palm" transform={`translate(${x} ${y}) scale(${scale})`} />)}
          <path d="M300 264 665 135 409 307m256-172-146 35" stroke="#ffe2a1" strokeWidth="2" strokeDasharray="5 6" opacity=".85" fill="none" />
          <ellipse cx="143" cy="238" rx="35" ry="13" fill="#827451" />
          <path d="M114 207h58v28c0 16-58 16-58 0Z" fill="#719896" stroke="#315b59" strokeWidth="2" />
          <ellipse cx="143" cy="207" rx="29" ry="10" fill="#a5c6ba" stroke="#315b59" strokeWidth="2" />
          <path d="m172 237 13-8 14 4v13l-13 7-14-5Z" fill="#214c51" stroke="#a9d5c8" />
          <path d="M665 176v-49m-8 49h16m-8-39-7-8m7 8 7-8" stroke="#263f3b" strokeWidth="4" strokeLinecap="round" />
          <circle cx="559" cy="315" r="6" fill="#f2ddb5" />
          <path d="M559 323l-7 12 8 6m-1-18 11 10 7-4m-18-6 8 15-2 9" stroke="#293f36" fill="none" strokeWidth="5" strokeLinecap="round" />
        </svg>
        {hotspots.map(({ label, x, y, Icon }, index) => <button type="button" key={label} className="hotspot"
          style={{ left: `${x / 8}%`, top: `${y / 4.52}%` }} aria-label={label} aria-pressed={index === selected}
          aria-controls="hotspot-detail" onClick={() => setSelected(index)}><Icon size={17} /></button>)}
      </div>
      <div className="diagram-detail" id="hotspot-detail" aria-live="polite">
        <span className="equipment-icon"><Icon size={24} /></span>
        <div><h3>{title}</h3><p>{text}</p></div>
      </div>
      <div className="diagram-footer"><span><i /> Water path</span><span><i /> Data path</span><span>Conceptual illustration</span></div>
    </div>
  );
}
