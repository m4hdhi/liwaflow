import type { equipment } from "../lib/farm";

type EquipmentKey = (typeof equipment)[number]["key"];

export function EquipmentArt({ kind }: { kind: EquipmentKey }) {
  return <svg viewBox="0 0 132 86" fill="none" aria-hidden="true" className="equipment-art">
    <path d="M10 68h112M24 24v48m84-48v48M10 42h112" stroke="#aac6b5" strokeDasharray="3 4" />
    <g stroke="#214e4b" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      {kind === "flow" && <>
        <path d="M17 46h98v17H17z" fill="#a7c2aa" /><path d="M28 41v27m77-27v27" />
        <path d="M48 44V29q18-14 36 0v15" fill="#e4ecd9" /><ellipse cx="66" cy="31" rx="13" ry="9" fill="#f8f5e5" />
        <path d="m66 31 7-4m-16 25h18m-4-4 4 4-4 4" />
      </>}
      {kind === "pressure" && <>
        <path d="M27 68h78M62 66V45h8v22" fill="#a7c2aa" />
        <circle cx="66" cy="32" r="19" fill="#a7c2aa" /><circle cx="66" cy="32" r="14" fill="#f8f5e5" />
        <path d="m66 32 7-8m-17 8h2m16 0h2m-10 7v3" />
      </>}
      {kind === "soil" && <>
        <rect x="49" y="17" width="34" height="34" rx="6" fill="#a7c2aa" /><path d="M56 51v20m10-20v20m10-20v20M58 35h16m-12-6h8" />
        <path d="M29 62h16m42 0h16" />
      </>}
      {kind === "tank" && <>
        <path d="M40 25h52v42q-26 15-52 0Z" fill="#e4ecd9" /><ellipse cx="66" cy="25" rx="26" ry="8" fill="#a7c2aa" />
        <path d="M41 57q26 8 50 0m-26-29v34" /><rect x="61" y="58" width="8" height="13" rx="3" fill="#214e4b" />
      </>}
      {kind === "gateway" && <>
        <rect x="43" y="28" width="47" height="37" rx="5" fill="#a7c2aa" /><path d="M52 28V14m29 14V14M51 54h30M54 58v4m7-4v4m7-4v4m7-4v4" />
        <circle cx="55" cy="43" r="2" /><circle cx="65" cy="43" r="2" /><circle cx="75" cy="43" r="2" />
      </>}
    </g>
  </svg>;
}
