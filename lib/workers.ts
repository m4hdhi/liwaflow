/**
 * Who is working and where, derived only from task assignments. There is no GPS: a worker's
 * location is the zone of their active task, and the UI labels it as simulated.
 */
import type { Issue, Role, Task } from "./api";

export type TeamMember = { id: string; role: Role; name: string };
export type ActivityItem = { at: number; actor: string | null };
export type WorkerState = {
  member: TeamMember;
  working: boolean;
  task: Task | null;
  /** Zone of the active task, or null for farm-wide tasks and workers off shift. */
  zone: string | null;
  openTasks: number;
  lastActivity: number | null;
};

const active = (task: Task) => task.status === "open" || task.status === "in_progress";

export function workerStates(team: TeamMember[], tasks: Task[], issues: Pick<Issue, "id" | "zone">[], activity: ActivityItem[]): WorkerState[] {
  return team.map(member => {
    const mine = tasks.filter(task => task.assigneeId === member.id);
    const open = mine.filter(active).sort((a, b) =>
      Number(b.status === "in_progress") - Number(a.status === "in_progress") || b.updatedAt - a.updatedAt);
    const task = open[0] ?? null;
    const zone = task ? task.zone ?? issues.find(issue => issue.id === task.issueId)?.zone ?? null : null;
    const times = [
      ...mine.map(item => item.updatedAt),
      ...activity.filter(item => item.actor && item.actor === member.name).map(item => item.at),
    ];
    return { member, working: !!task, task, zone, openTasks: open.length, lastActivity: times.length ? Math.max(...times) : null };
  });
}

export function teamSummary(states: WorkerState[], tasks: Task[], startOfDay: number) {
  return {
    onShift: states.filter(state => state.working).length,
    openTasks: tasks.filter(active).length,
    doneToday: tasks.filter(task => task.status === "done" && (task.completedAt ?? 0) >= startOfDay).length,
  };
}

export const initials = (name: string) =>
  name.replace(/\(.*?\)/g, "").trim().split(/\s+/).slice(0, 2).map(part => part[0]?.toUpperCase() ?? "").join("") || "?";
