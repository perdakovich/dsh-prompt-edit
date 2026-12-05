import { isRecord } from "./wire.ts";

export * from "./wire.ts";

export interface ModelSelectionSpec {
  readonly provider: string;
  readonly model: string;
  readonly reasoningEffort?: string;
}

export interface SessionEventRecord {
  readonly seq: number;
  readonly type: string;
  readonly time?: number;
  readonly surfaceOp?: string;
  readonly data?: unknown;
}

export interface SessionHeaderLike {
  readonly id?: string;
  readonly cwd?: string;
  readonly agentPreset?: string;
}

export interface TitleSnapshotLike {
  readonly title?: string | null;
  readonly source?: { readonly kind?: string } | null;
}

export interface ProjectionValuesLike {
  readonly title?: string | TitleSnapshotLike | null;
  readonly modelSelection?:
    | {
        readonly lastUsed?: ModelSelectionSpec | null;
        readonly next?: ModelSelectionSpec | null;
      }
    | ModelSelectionSpec
    | null;
}

export type ContentBlock =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: string; readonly [key: string]: unknown };

export type EditPlanResult =
  | {
      readonly ok: true;
      readonly mode: "fork" | "fresh";
      readonly boundary: number | null;
      readonly newContent: ContentBlock[];
      readonly clientTimeZone?: string;
      readonly cwd?: string;
      readonly agentPreset?: string;
      readonly modelSelection?: ModelSelectionSpec;
      readonly needsModelRestore: boolean;
      readonly titleToApply?: string;
    }
  | {
      readonly ok: false;
      readonly error: string;
    };

function normalizeModelSelection(raw: unknown): ModelSelectionSpec | undefined {
  if (!isRecord(raw)) return undefined;
  if (typeof raw.provider !== "string" || raw.provider.length === 0) return undefined;
  if (typeof raw.model !== "string" || raw.model.length === 0) return undefined;
  const effort =
    typeof raw.reasoningEffort === "string" && raw.reasoningEffort.length > 0
      ? raw.reasoningEffort
      : undefined;
  return effort === undefined
    ? { provider: raw.provider, model: raw.model }
    : { provider: raw.provider, model: raw.model, reasoningEffort: effort };
}

function sameModelSelection(
  a: ModelSelectionSpec | undefined,
  b: ModelSelectionSpec | undefined,
): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return (
    a.provider === b.provider &&
    a.model === b.model &&
    a.reasoningEffort === b.reasoningEffort
  );
}

function isCompactionReplacementMessage(event: SessionEventRecord): boolean {
  if (event.surfaceOp === "replace") return true;
  if (!isRecord(event.data) || !isRecord(event.data.source)) return false;
  return event.data.source.kind === "plugin" && event.data.source.plugin === "compact";
}

export function computeEditPlan(
  events: readonly SessionEventRecord[],
  rawSeq: number,
  rawText: string,
  header?: SessionHeaderLike,
  projections?: ProjectionValuesLike,
  liveTitle?: TitleSnapshotLike,
): EditPlanResult {
  if (!Number.isFinite(rawSeq) || rawSeq < 0) {
    return { ok: false, error: "Invalid sequence number" };
  }
  const targetSeq = Math.floor(rawSeq);

  const sorted = [...events].sort((a, b) => a.seq - b.seq);
  const target = sorted.find(
    (event) =>
      event.seq === targetSeq &&
      event.type === "user/message" &&
      isRecord(event.data) &&
      isRecord(event.data.source) &&
      event.data.source.kind === "user",
  );
  if (!target || !isRecord(target.data)) {
    return { ok: false, error: "Target user message not found" };
  }

  const rawContent = Array.isArray(target.data.content) ? target.data.content : [];
  const nonTextBlocks: ContentBlock[] = [];
  for (const item of rawContent) {
    if (isRecord(item) && typeof item.type === "string" && item.type !== "text") {
      nonTextBlocks.push(item as ContentBlock);
    }
  }

  if (rawText.trim() === "" && nonTextBlocks.length === 0) {
    return { ok: false, error: "Prompt cannot be empty" };
  }

  const newContent: ContentBlock[] = [
    ...nonTextBlocks,
    ...(rawText.length > 0 ? [{ type: "text" as const, text: rawText }] : []),
  ];

  let inTurn = false;
  let lastCompletedPrefixSeq: number | null = null;
  let canAdvanceCompletedPrefix = false;
  let lastStepEndSeqInTurn: number | null = null;
  let lastMessageSeqInTurnOrStep: number | null = null;

  for (const event of sorted) {
    if (event.seq >= targetSeq) break;

    if (event.type === "turn/start") {
      inTurn = true;
      canAdvanceCompletedPrefix = false;
      lastStepEndSeqInTurn = null;
      lastMessageSeqInTurnOrStep = null;
    } else if (event.type === "turn/end") {
      inTurn = false;
      lastCompletedPrefixSeq = event.seq;
      canAdvanceCompletedPrefix = true;
      lastStepEndSeqInTurn = null;
      lastMessageSeqInTurnOrStep = null;
    } else if (!inTurn) {
      if (canAdvanceCompletedPrefix) {
        const isAppendedUserMessage =
          event.type === "user/message" && !isCompactionReplacementMessage(event);
        if (isAppendedUserMessage || event.type === "agent/inbox/spliced") {
          canAdvanceCompletedPrefix = false;
        } else {
          lastCompletedPrefixSeq = event.seq;
        }
      }
    } else if (event.type === "step/end") {
      lastStepEndSeqInTurn = event.seq;
      lastMessageSeqInTurnOrStep = null;
    } else if (event.type === "user/message" && !isCompactionReplacementMessage(event)) {
      lastMessageSeqInTurnOrStep = event.seq;
    }
  }

  let boundary: number | null;
  if (inTurn && lastStepEndSeqInTurn !== null) {
    boundary = lastMessageSeqInTurnOrStep ?? lastStepEndSeqInTurn;
  } else if (inTurn && lastMessageSeqInTurnOrStep !== null) {
    boundary = lastMessageSeqInTurnOrStep;
  } else {
    boundary = lastCompletedPrefixSeq;
  }

  let modelAtBoundary: ModelSelectionSpec | undefined = undefined;
  let modelAtTarget: ModelSelectionSpec | undefined = undefined;
  let presetAtTarget: string | undefined =
    header && typeof header.agentPreset === "string" && header.agentPreset.length > 0
      ? header.agentPreset
      : undefined;

  let userTitleAtBoundary: string | undefined = undefined;
  let latestUserTitle: string | undefined = undefined;

  for (const event of sorted) {
    if (event.type === "model/selection" && isRecord(event.data)) {
      const parsed = normalizeModelSelection(event.data.selection ?? event.data);
      if (parsed) {
        if (boundary !== null && event.seq <= boundary) modelAtBoundary = parsed;
        if (event.seq <= targetSeq) modelAtTarget = parsed;
      }
    } else if (event.type === "request/header" && isRecord(event.data)) {
      const parsed = normalizeModelSelection(event.data.model ?? event.data);
      if (parsed) {
        if (boundary !== null && event.seq <= boundary && !modelAtBoundary) modelAtBoundary = parsed;
        if (event.seq <= targetSeq && !modelAtTarget) modelAtTarget = parsed;
      }
    } else if (event.type === "agent-preset/selected" && isRecord(event.data)) {
      if (
        event.seq <= targetSeq &&
        typeof event.data.presetId === "string" &&
        event.data.presetId.length > 0
      ) {
        presetAtTarget = event.data.presetId;
      }
    } else if (event.type === "session/title" && isRecord(event.data)) {
      const titleText = typeof event.data.title === "string" ? event.data.title.trim() : "";
      const sourceKind = isRecord(event.data.source) ? event.data.source.kind : undefined;
      if (titleText.length > 0) {
        if (sourceKind === "user") {
          latestUserTitle = titleText;
          if (boundary !== null && event.seq <= boundary) {
            userTitleAtBoundary = titleText;
          }
        } else {
          latestUserTitle = undefined;
          if (boundary !== null && event.seq <= boundary) {
            userTitleAtBoundary = undefined;
          }
        }
      }
    }
  }

  if (!modelAtTarget && projections?.modelSelection) {
    const proj = projections.modelSelection;
    if (isRecord(proj) && ("next" in proj || "lastUsed" in proj)) {
      modelAtTarget =
        normalizeModelSelection((proj as { next?: unknown }).next) ??
        normalizeModelSelection((proj as { lastUsed?: unknown }).lastUsed);
    } else {
      modelAtTarget = normalizeModelSelection(proj);
    }
  }

  if (
    !latestUserTitle &&
    liveTitle &&
    liveTitle.source?.kind === "user" &&
    typeof liveTitle.title === "string"
  ) {
    const trimmed = liveTitle.title.trim();
    if (trimmed.length > 0) latestUserTitle = trimmed;
  }

  const needsModelRestore =
    modelAtTarget !== undefined &&
    (boundary === null ||
      !sameModelSelection(modelAtBoundary, modelAtTarget) ||
      modelAtTarget.reasoningEffort !== undefined);

  const titleToApply =
    latestUserTitle !== undefined &&
    (boundary === null || userTitleAtBoundary !== latestUserTitle)
      ? latestUserTitle
      : undefined;

  const sourceObj = isRecord(target.data.source) ? target.data.source : undefined;
  const clientTimeZone =
    sourceObj &&
    typeof sourceObj.clientTimeZone === "string" &&
    sourceObj.clientTimeZone.length > 0
      ? sourceObj.clientTimeZone
      : undefined;

  const cwd =
    header && typeof header.cwd === "string" && header.cwd.length > 0 ? header.cwd : undefined;

  return {
    ok: true,
    mode: boundary !== null ? "fork" : "fresh",
    boundary,
    newContent,
    ...(clientTimeZone === undefined ? {} : { clientTimeZone }),
    ...(cwd === undefined ? {} : { cwd }),
    ...(presetAtTarget === undefined ? {} : { agentPreset: presetAtTarget }),
    ...(modelAtTarget === undefined ? {} : { modelSelection: modelAtTarget }),
    needsModelRestore,
    ...(titleToApply === undefined ? {} : { titleToApply }),
  };
}
