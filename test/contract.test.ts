import test from "node:test";
import assert from "node:assert/strict";
import {
  computeEditPlan,
  parseDetachOutcome,
  parseResolveOutcome,
  type SessionEventRecord,
} from "../src/contract.ts";

test("Turn 1 initial prompt edit produces fresh mode with boundary = null", () => {
  const events: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    {
      seq: 1,
      type: "user/message",
      data: {
        content: [{ type: "text", text: "original first prompt" }],
        source: { kind: "user", clientTimeZone: "Europe/Moscow" },
      },
    },
    { seq: 2, type: "step/start", data: { turn: 1, step: 1 } },
    { seq: 3, type: "assistant/message", data: { content: [] } },
    { seq: 4, type: "step/end", data: { turn: 1, step: 1 } },
    { seq: 5, type: "turn/end", data: { turn: 1, reason: { kind: "completed" } } },
  ];

  const plan = computeEditPlan(events, 1, "rewritten first prompt", { cwd: "/work/repo" });
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.mode, "fresh");
  assert.equal(plan.boundary, null);
  assert.equal(plan.cwd, "/work/repo");
  assert.equal(plan.clientTimeZone, "Europe/Moscow");
  assert.deepEqual(plan.newContent, [{ type: "text", text: "rewritten first prompt" }]);
});

test("Turn 2 initial prompt advances boundary across inter-turn compaction & model switch, stopping at inbox splice", () => {
  const events: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    { seq: 1, type: "user/message", data: { content: [{ type: "text", text: "t1" }], source: { kind: "user" } } },
    { seq: 2, type: "turn/end", data: { turn: 1, reason: { kind: "completed" } } },
    { seq: 3, type: "compaction/summary", data: { compactionId: "cmp-1" } },
    {
      seq: 4,
      type: "user/message",
      surfaceOp: "replace",
      data: { source: { kind: "plugin", plugin: "compact", compactionId: "cmp-1" } },
    },
    {
      seq: 5,
      type: "model/selection",
      data: { provider: "anthropic", model: "claude-sonnet-4-5", reasoningEffort: "high" },
    },
    {
      seq: 6,
      type: "agent/inbox/spliced",
      data: { target: "next-turn", start: 0, removedCount: 0, inserted: [{ id: "m2" }] },
    },
    { seq: 7, type: "turn/start", data: { turn: 2 } },
    { seq: 8, type: "agent/inbox/spliced", data: { target: "next-turn", start: 0, removedCount: 1, inserted: [] } },
    { seq: 9, type: "user/message", data: { content: [{ type: "text", text: "t2" }], source: { kind: "user" } } },
  ];

  const plan = computeEditPlan(events, 9, "t2 edited");
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.mode, "fork");
  // Includes compaction (3, 4) and model/selection (5), stops before agent/inbox/spliced (6)!
  assert.equal(plan.boundary, 5);
  assert.deepEqual(plan.modelSelection, {
    provider: "anthropic",
    model: "claude-sonnet-4-5",
    reasoningEffort: "high",
  });
  // reasoningEffort is set so needsModelRestore ensures child retains high effort
  assert.equal(plan.needsModelRestore, true);
});

test("Steering edit in subagent/schedule-opened turn preserves all prior completed steps (#5)", () => {
  const events: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    { seq: 1, type: "user/message", data: { content: [{ type: "text", text: "go" }], source: { kind: "user" } } },
    { seq: 2, type: "turn/end", data: { turn: 1, reason: { kind: "completed" } } },
    // Turn 2 opened by subagent-settled wakeup (source.kind !== "user")
    { seq: 3, type: "turn/start", data: { turn: 2 } },
    {
      seq: 4,
      type: "user/message",
      data: { content: [{ type: "text", text: "subagent result" }], source: { kind: "subagent-settled" } },
    },
    { seq: 5, type: "step/start", data: { turn: 2, step: 1 } },
    { seq: 6, type: "assistant/message", data: { content: [] } },
    { seq: 7, type: "step/end", data: { turn: 2, step: 1 } },
    // First human message in Turn 2 (mid-turn steering)
    {
      seq: 8,
      type: "user/message",
      data: { content: [{ type: "text", text: "steer me" }], source: { kind: "user" } },
    },
  ];

  const plan = computeEditPlan(events, 8, "steer me better");
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.mode, "fork");
  assert.equal(plan.boundary, 7);
});

test("Batched multi-message claim before step/end preserves earlier message in batch (#5)", () => {
  const events: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    { seq: 1, type: "user/message", data: { content: [{ type: "text", text: "msg A" }], source: { kind: "user" } } },
    { seq: 2, type: "user/message", data: { content: [{ type: "text", text: "msg B" }], source: { kind: "user" } } },
  ];

  const plan = computeEditPlan(events, 2, "msg B fixed");
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.equal(plan.mode, "fork");
  assert.equal(plan.boundary, 1);
});

test("Attachment-only edit (empty text with preserved image/file) is accepted (#4)", () => {
  const imgBlock = { type: "image", attachment: { id: "att-1", name: "shot.png" } };
  const events: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    {
      seq: 1,
      type: "user/message",
      data: {
        content: [imgBlock, { type: "text", text: "remove this caption" }],
        source: { kind: "user" },
      },
    },
  ];

  const plan = computeEditPlan(events, 1, "");
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  assert.deepEqual(plan.newContent, [imgBlock]);

  // Without attachments, empty/whitespace text is rejected
  const noAttPlan = computeEditPlan(
    [
      { seq: 0, type: "turn/start", data: { turn: 1 } },
      { seq: 1, type: "user/message", data: { content: [{ type: "text", text: "hi" }], source: { kind: "user" } } },
    ],
    1,
    "   ",
  );
  assert.equal(noAttPlan.ok, false);
});

test("User-pinned session title is preserved on fresh Turn-1 rewrite while auto-title is left unpinned (#6)", () => {
  const baseEvents: SessionEventRecord[] = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    { seq: 1, type: "user/message", data: { content: [{ type: "text", text: "hello" }], source: { kind: "user" } } },
  ];

  const autoTitled = computeEditPlan(
    [...baseEvents, { seq: 2, type: "session/title", data: { title: "Auto Hello", source: { kind: "fallback" } } }],
    1,
    "new topic",
  );
  assert.equal(autoTitled.ok, true);
  if (autoTitled.ok) {
    assert.equal(autoTitled.titleToApply, undefined);
  }

  const userTitled = computeEditPlan(
    [...baseEvents, { seq: 2, type: "session/title", data: { title: "My Custom Title", source: { kind: "user" } } }],
    1,
    "new topic",
  );
  assert.equal(userTitled.ok, true);
  if (userTitled.ok) {
    assert.equal(userTitled.titleToApply, "My Custom Title");
  }
});

test("Wire outcome parsers validate strict ResolveOutcome and DetachOutcome shapes", () => {
  assert.deepEqual(
    parseResolveOutcome({ ok: true, mode: "fork", childId: "session-2", oldSessionId: "session-1" }),
    { ok: true, mode: "fork", childId: "session-2", oldSessionId: "session-1" },
  );
  assert.throws(() => parseResolveOutcome({ ok: true, mode: "invalid", childId: "s", oldSessionId: "o" }));
  assert.deepEqual(parseDetachOutcome({ ok: true }), { ok: true });
  assert.deepEqual(parseDetachOutcome({ ok: false, error: "boom" }), { ok: false, error: "boom" });
});
