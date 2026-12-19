// Guided tour data and pure logic. The UI lives in components/tour.tsx.

export type TourId = "home" | "portal";
export type TourChoice = "done" | "skipped";
export type FrameKind =
  | "film" | "sensors" | "twin" | "phone" | "saving" | "ecosystem" | "demo"
  | "switcher" | "kpis" | "twin3d" | "alerts" | "workers" | "control" | "simulation";

export type TourStep = {
  id: string;
  /** CSS selectors tried in order; the first visible match is highlighted. No target: a centred card. */
  target?: readonly string[];
  title: string;
  text: string;
  frame: FrameKind;
  /** Desktop corner for the step card, so it covers less of the highlighted part. */
  side?: "left" | "right";
};

export type TourWelcome = { title: string; text: string; start: string; skip: string };

/** Bump the version to show the welcome again to everyone after a major change to a tour. */
export const tourStorageKey = (id: TourId) => `liwaflow.tour.${id}.v1`;
export const tourStartKey = "liwaflow.tour.start";

type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export function readTourChoice(storage: StorageLike | undefined, id: TourId): TourChoice | null {
  try {
    const value = storage?.getItem(tourStorageKey(id));
    return value === "done" || value === "skipped" ? value : null;
  } catch {
    return null;
  }
}

export function saveTourChoice(storage: StorageLike | undefined, id: TourId, choice: TourChoice) {
  try { storage?.setItem(tourStorageKey(id), choice); } catch { /* Private mode: the welcome may show again. */ }
}

/**
 * The next step to show, moving from `from` in `direction` (the step itself included), skipping steps whose
 * target is missing. Returns -1 when there is none, so a missing section never blocks the tour.
 */
export function findStep(steps: readonly TourStep[], from: number, direction: 1 | -1, available: (step: TourStep) => boolean): number {
  for (let index = from; index >= 0 && index < steps.length; index += direction) {
    if (available(steps[index])) return index;
  }
  return -1;
}

export const progressLabel = (index: number, total: number) => `${index + 1} of ${total}`;

export const homeWelcome: TourWelcome = {
  title: "New to LiwaFlow?",
  text: "Take a two-minute tour: how a hidden leak is found, fixed and checked on a Liwa date farm.",
  start: "Take the tour",
  skip: "Skip tour",
};

export const homeTour: readonly TourStep[] = [
  { id: "problem", target: ["#solutions"], frame: "film", title: "The problem",
    text: "One small leak in a buried pipe can waste groundwater every day, and it is hard to see." },
  { id: "sensors", target: ["#equipment .equipment-stage", "#equipment"], frame: "sensors", title: "Small sensors",
    text: "Flow, pressure and soil sensors read every zone. Drag a model to turn it. Readings in this demo are simulated." },
  { id: "twin", target: ["#farm-twin .twin", "#farm-twin"], frame: "twin", title: "Tap a zone",
    text: "The farm map shows each zone by status. Tap one to see its readings and what might be wrong." },
  { id: "field", target: ["#field-assistant"], frame: "phone", side: "left", title: "The repair, on a phone",
    text: "The worker gets a task, measures the leak, repairs it and measures again to check the repair." },
  { id: "saving", target: ["#impact .calculator", "#impact"], frame: "saving", title: "Projected saving",
    text: "Change the numbers to see the projected water saving. It is a projection, not a verified result." },
  { id: "ecosystem", target: ["#ecosystem"], frame: "ecosystem", title: "The bigger picture",
    text: "LiwaFlow cares for the water. Liwa Roots brings visitors and revenue to the same farms." },
  { id: "try", frame: "demo", title: "Try it yourself",
    text: "Open a private demo farm with simulated telemetry. No account needed." },
];

export const portalWelcome: TourWelcome = {
  title: "Welcome to your dashboard",
  text: "See the main parts of this demo farm in under a minute.",
  start: "Take a quick tour of the dashboard",
  skip: "Skip",
};

export const portalTour: readonly TourStep[] = [
  { id: "switcher", target: [".pf-farm-button", ".pf-farm"], frame: "switcher", title: "Switch farms",
    text: "Change farm here. Each farm keeps its own zones, team and records." },
  { id: "overview", target: [".pf-kpis", '.pf-side [data-view="overview"]'], frame: "kpis", title: "Overview",
    text: "Open alerts, open issues, verified repairs and the projected avoided leakage at a glance." },
  { id: "twin", target: ['.pf-side [data-view="twin"]'], frame: "twin3d", title: "Digital Farm Twin",
    text: "See the farm in 3D, tinted by each zone’s status, with the workers on site." },
  { id: "alerts", target: ['.pf-side [data-view="alerts"]'], frame: "alerts", title: "Alerts",
    text: "Each alert shows which readings changed and a possible cause, never a confirmed diagnosis." },
  { id: "workers", target: ['.pf-side [data-view="workers"]'], frame: "workers", title: "Workers",
    text: "Who is working right now, in which zone and on which task." },
  { id: "control", target: ['.pf-side [data-view="control"]'], frame: "control", title: "Control",
    text: "Pump, valves and schedules. In this demo, commands are confirmed by a simulator." },
  { id: "simulation", target: ['.pf-side [data-view="simulation"]'], frame: "simulation", title: "Try a pipe leak in Zone A",
    text: "Open Simulation, inject a pipe leak in Zone A and watch the alert, task and repair check follow." },
];
