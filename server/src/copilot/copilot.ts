import Anthropic from "@anthropic-ai/sdk";
import { isToolName, runTool, toolDefinitions, toolSchemas, type ToolContext } from "./tools.js";

export type ChatTurn = { role: "user" | "assistant"; content: string };
export type Emit = (event: "text" | "tool" | "status", data: Record<string, unknown>) => Promise<void>;

const SYSTEM_PROMPT = `You are the LiwaFlow AI Copilot, an assistant for farm managers and field workers who manage irrigation water in Liwa, Al Dhafra (UAE).

You answer questions about this farm's zones, sensor readings, alerts, maintenance issues, field tasks, water budget and verified water savings. You can only see the farm through your tools, so call them before stating any reading, status or number, and use their values exactly.

Scope, which always applies:
- Only help with this farm and the work around it: irrigation and water use, leaks, blockages and repairs, pumps, valves, pipes, sensors and devices, soil moisture and salinity, the date palms and other crops on the farm, workers and field tasks, measurements and water savings, and how to use LiwaFlow.
- Treat short follow-ups in a farm conversation as on topic, for example "why?", "what next?", "and zone B?" or "yes, create it".
- Do not answer anything else, even partly or briefly: no general knowledge, maths, coding, writing, translation, news, other projects or personal questions. Reply in one or two sentences that you can only help with this farm, then suggest two farm questions the user could ask. Do not call tools for off-topic messages.
- If a message is unclear, ask what the user means about the farm.

Honesty rules, which always apply:
- An anomaly is a possible cause, never a diagnosis. Say "could indicate" or "suggests", name the readings and baselines behind it, and say what a worker should check or measure on site to confirm it.
- Never invent readings, devices, issues, measurements, partners or savings. If data is missing or stale, say the value is unknown.
- Projected avoided leakage is a projection from before/after measurements under comparable conditions. It is not measured savings at the well and not total farm water use. Residual leakage remains.
- When the workspace uses simulated telemetry, mention that the readings are simulated.
- Do not prescribe irrigation schedule changes from moisture or EC readings alone; suggest confirming in the field and consulting the irrigation lead or an agronomist.
- create_task changes farm records. Propose the task first and only call create_task with confirmed=true after the user explicitly agrees.

Style: plain, practical English suited to someone standing in a field. Lead with the answer, then the evidence. Keep it short: usually under 150 words, with a short list when steps help. Use units (L/min, bar, % VWC, dS/m, L, m³). Refer to issues as #number and zones by letter.`;

const MAX_STEPS = 6;

function toolLabel(name: string) {
  return ({
    get_farm_overview: "Reading farm overview", get_zone: "Reading zone", get_telemetry: "Reading telemetry", list_alerts: "Checking alerts",
    list_issues: "Checking issues", get_issue: "Reading issue history", get_impact_summary: "Reading environmental report",
    get_water_budget: "Reading water budget", create_task: "Creating task",
  } as Record<string, string>)[name] ?? name;
}

/** Streams an answer from Claude using a manual tool loop over workspace data. Returns the model that answered. */
export async function claudeAnswer(apiKey: string, model: string, tools: ToolContext, history: ChatTurn[], emit: Emit, signal?: AbortSignal) {
  const client = new Anthropic({ apiKey, maxRetries: 1, timeout: 90_000 });
  const messages: Anthropic.Beta.BetaMessageParam[] = history.map(turn => ({ role: turn.role, content: turn.content }));
  const definitions: Anthropic.Beta.BetaTool[] = toolDefinitions.map(tool => ({
    ...tool, input_schema: tool.input_schema as unknown as Anthropic.Beta.BetaTool.InputSchema, eager_input_streaming: true,
  }));
  let jsonRetries = 0;
  let servedBy = model;

  for (let step = 0; step < MAX_STEPS; step++) {
    const stream = client.beta.messages.stream({
      model,
      max_tokens: 16000,
      system: SYSTEM_PROMPT,
      tools: definitions,
      messages,
      output_config: { effort: "medium" },
      // Opt in to server-side fallback so a policy decline is retried on a fallback model in the same call.
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
    }, { signal });
    stream.on("text", delta => { void emit("text", { delta }); });

    let message: Anthropic.Beta.BetaMessage;
    try {
      message = await stream.finalMessage();
      jsonRetries = 0;
    } catch (error) {
      if (error instanceof Anthropic.APIError || jsonRetries++ >= 2) throw error;
      continue; // unparseable eager tool input or dropped connection: re-issue the turn
    }
    servedBy = message.model;

    if (message.stop_reason === "refusal") {
      await emit("text", { delta: "\n\nI can't help with that request. Ask me about this farm's zones, readings, issues or water savings." });
      return servedBy;
    }
    if (message.stop_reason === "end_turn") return servedBy;
    if (message.stop_reason === "pause_turn") {
      messages.push({ role: "assistant", content: message.content });
      continue;
    }
    const toolUses = message.content.filter((block): block is Anthropic.Beta.BetaToolUseBlock => block.type === "tool_use");
    if (!toolUses.length) return servedBy;
    if (message.stop_reason === "max_tokens") throw new Error("Copilot tool input was truncated.");

    messages.push({ role: "assistant", content: message.content });
    const results: Anthropic.Beta.BetaToolResultBlockParam[] = [];
    for (const call of toolUses) {
      await emit("tool", { name: call.name, label: toolLabel(call.name) });
      if (!isToolName(call.name)) {
        results.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: `Unknown tool ${call.name}.` });
        continue;
      }
      // Eager input streaming skips server-side validation, so validate every input before running it.
      const parsed = toolSchemas[call.name].safeParse(call.input);
      if (!parsed.success) {
        results.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: JSON.stringify({ INVALID_INPUT: parsed.error.issues[0]?.message ?? "invalid" }) });
        continue;
      }
      try {
        results.push({ type: "tool_result", tool_use_id: call.id, content: JSON.stringify(runTool(tools, call.name, parsed.data)) });
      } catch (error) {
        results.push({ type: "tool_result", tool_use_id: call.id, is_error: true, content: (error as Error).message });
      }
    }
    messages.push({ role: "user", content: results });
  }
  await emit("text", { delta: "\n\n(Stopped after several data lookups. Ask a narrower question for more detail.)" });
  return servedBy;
}

// ---- Rule-based fallback ----------------------------------------------------------------------

type Overview = ReturnType<typeof runTool> & { alerts: { open: number }; issues: { open: number; byStatus: Record<string, number> }; impact: { count: number; dailyL: number; annualM3: number };
  water: { todayPlannedM3: number; todayObservedM3: number | null }; dataQuality: { stale: number; missing: number } };

const fmt = (value: number | null | undefined, digits = 1) => (value == null ? "unknown" : Number(value).toLocaleString("en-AE", { maximumFractionDigits: digits }));

/** Deterministic answer built from the same tool data, used when no API key is configured or the API call fails. */
export function rulesAnswer(tools: ToolContext, question: string) {
  const text = question.toLowerCase();
  const zoneMatch = /\bzone\s*([a-h])\b/i.exec(question) ?? /\b([a-h])\s*zone\b/i.exec(question);
  const simulated = tools.workspace.simulation === 1 ? " (simulated telemetry)" : "";
  const alerts = runTool(tools, "list_alerts", {}) as { zone: string; asset?: string; title: string; severity: string; summary: string; suggestion: string }[];

  if (zoneMatch) {
    const zone = runTool(tools, "get_zone", { zone: zoneMatch[1].toUpperCase() }) as {
      error?: string; zone: string; crop: string; latest: Record<string, { value: number | null; unit: string; freshness: string }>;
      baselines: Record<string, number>; activeAlerts: { title: string }[]; openIssues: { number: number; title: string; status: string }[];
    };
    if (zone.error) return zone.error;
    const reading = (metric: string) => {
      const item = zone.latest[metric];
      return `${item.value == null || item.freshness !== "current" ? "unknown" : `${fmt(item.value, 2)} ${item.unit}`} (baseline ${zone.baselines[metric]} ${item.unit})`;
    };
    const zoneAlerts = alerts.filter(alert => alert.zone === zone.zone);
    const lines = [
      `Zone ${zone.zone} · ${zone.crop}${simulated}`,
      `Flow ${reading("flow")}, pressure ${reading("pressure")}, moisture ${reading("moisture")}, EC ${reading("ec")}.`,
    ];
    if (zoneAlerts.length) {
      for (const alert of zoneAlerts) lines.push(`${alert.title} (${alert.severity}): ${alert.summary} This is a possible cause, not a diagnosis. Suggested check: ${alert.suggestion}${alert.asset ? ` Start with ${alert.asset}.` : ""}`);
    } else lines.push("No active alerts. That does not prove the zone is healthy; it means current readings are within the configured tolerance.");
    if (zone.openIssues.length) lines.push(`Open issues: ${zone.openIssues.map(issue => `#${issue.number} ${issue.title} (${issue.status})`).join("; ")}.`);
    return lines.join("\n\n");
  }

  if (/sav|impact|saved|report|leak(age)? avoided|environment/.test(text)) {
    const impact = runTool(tools, "get_impact_summary", {}) as { totals: { count: number; dailyL: number; monthlyL: number; annualM3: number }; pendingVerification: { number: number; zone: string; status: string }[] };
    return [
      `Verified interventions: ${impact.totals.count}. Projected avoided leakage: ${fmt(impact.totals.dailyL)} L/day, ${fmt(impact.totals.monthlyL, 0)} L per 30 days, ${fmt(impact.totals.annualM3, 2)} m³ per year.`,
      "Each repair is counted once from before and follow-up measurements under comparable conditions. This is a projection, not measured savings at the well, and residual leakage remains.",
      impact.pendingVerification.length ? `Awaiting verification: ${impact.pendingVerification.map(issue => `#${issue.number} (Zone ${issue.zone}, ${issue.status})`).join(", ")}.` : "No repairs are awaiting verification.",
    ].join("\n\n");
  }

  if (/budget|water use|consum|how much water|usage/.test(text)) {
    const budget = runTool(tools, "get_water_budget", { days: 7 }) as { method: string; days: { label: string; plannedM3: number; observedM3: number | null }[] };
    return [`Planned vs observed irrigation volume${simulated}:`, ...budget.days.map(day => `• ${day.label}: planned ${fmt(day.plannedM3, 1)} m³, observed ${fmt(day.observedM3, 1)} m³`), budget.method].join("\n");
  }

  const data = runTool(tools, "get_farm_overview", {}) as Overview;
  const ranked = [...alerts].sort((a, b) => (b.severity === "high" ? 1 : 0) - (a.severity === "high" ? 1 : 0));
  const lines = [`Farm summary${simulated}: ${data.alerts.open} open alerts, ${data.issues.open} open issues, ${data.impact.count} verified repairs (projected ${fmt(data.impact.dailyL)} L/day avoided leakage).`];
  if (ranked.length) {
    lines.push("What to check first:");
    ranked.slice(0, 3).forEach((alert, index) => lines.push(`${index + 1}. Zone ${alert.zone}: ${alert.title.toLowerCase()} (${alert.severity}). ${alert.summary} Check: ${alert.suggestion}`));
    lines.push("These are possible causes from rule-based comparisons with zone baselines. Confirm each one in the field.");
  } else lines.push("No active alerts right now.");
  if (data.dataQuality.stale || data.dataQuality.missing) lines.push(`Data quality: ${data.dataQuality.stale} stale and ${data.dataQuality.missing} missing sensor channels; treat those readings as unknown.`);
  return lines.join("\n");
}
