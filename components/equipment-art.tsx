import Image from "next/image";
import type { equipment } from "../lib/farm";

type EquipmentKey = (typeof equipment)[number]["key"];

/** A still of the same illustrative 3D model shown in the equipment viewer, rendered by tools/render-3d. */
export function EquipmentArt({ kind }: { kind: EquipmentKey }) {
  return <span className="equipment-art" data-kind={kind}>
    <Image src={`/images/3d/equipment-${kind}.webp`} alt="" width={640} height={480} sizes="150px" />
  </span>;
}
