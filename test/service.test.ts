import test from "node:test";
import assert from "node:assert/strict";
import { Context } from "@deepseek-ai/cordis";
import PromptEditService from "../lib/index.js";
import { TYPERT } from "../lib/typert.host.js";

function createMockHost(options?: {
  runningSource?: boolean;
  childHasPendingInbox?: boolean;
  modelStyle?: "agent-model" | "legacy-controller";
}) {
  const calls: string[] = [];
  const cancelArgs: unknown[] = [];
  const archiveCalls: Array<{ sessionId: string; options: unknown }> = [];
  const detachCalls: string[] = [];
  const followups: unknown[] = [];
  const modelSelections: unknown[] = [];
  const renames: Array<{ title: string }> = [];
  const effectDisposers: Array<() => void> = [];
  let inboxCleared = false;
  let observationDisposed = 0;

  let sourceStatus = options?.runningSource ? "running" : "idle";
  const sourceAgent = {
    id: "session-parent",
    get status() {
      return sourceStatus;
    },
    session: { id: "session-parent" },
    cancel(cause: unknown, opts?: unknown) {
      calls.push("source.cancel");
      cancelArgs.push({ cause, opts });
      sourceStatus = "idle";
    },
    async whenIdle() {
      calls.push("source.whenIdle");
    },
    followup() {},
  };

  const childAgent: any = {
    id: "session-child",
    status: "idle",
    session: { id: "session-child" },
    inbox: {
      hasPending: Boolean(options?.childHasPendingInbox),
      clear() {
        calls.push("child.inbox.clear");
        inboxCleared = true;
      },
    },
    ...(options?.modelStyle === "agent-model"
      ? {
          model: {
            select(sel: unknown) {
              calls.push("child.model.select");
              modelSelections.push(sel);
            },
          },
        }
      : {}),
    cancel() {},
    followup(msg: unknown) {
      calls.push("child.followup");
      followups.push(msg);
    },
  };

  const agentsMap = new Map<string, any>([["session-parent", sourceAgent]]);

  const events = [
    { seq: 0, type: "turn/start", data: { turn: 1 } },
    { seq: 1, type: "step/start", data: { turn: 1, step: 1 } },
    {
      seq: 2,
      type: "agent/inbox/spliced",
      data: { target: "next-step", start: 0, removedCount: 0, inserted: [{ id: "old-steer" }] },
    },
    { seq: 3, type: "step/end", data: { turn: 1, step: 1 } },
    {
      seq: 4,
      type: "agent/inbox/spliced",
      data: { target: "next-step", start: 0, removedCount: 1, inserted: [] },
    },
    {
      seq: 5,
      type: "user/message",
      data: {
        content: [{ type: "text", text: "old steer" }],
        source: { kind: "user", clientTimeZone: "UTC" },
      },
    },
    {
      seq: 6,
      type: "model/selection",
      data: { provider: "openai", model: "gpt-5", reasoningEffort: "high" },
    },
  ];

  const services: Record<string, any> = {
    agents: {
      get: (id: string) => agentsMap.get(id),
    },
    sessionQuery: {
      async observeSession(id: string) {
        calls.push(`observe:${id}`);
        return {
          header: { id, cwd: "/repo", agentPreset: "default" },
          events,
          projections: {
            values: {
              modelSelection: {
                next: { provider: "openai", model: "gpt-5", reasoningEffort: "high" },
              },
            },
          },
          [Symbol.dispose]() {
            observationDisposed += 1;
          },
        };
      },
    },
    sessionTitle: {
      get: () => ({ title: "Pinned Name", source: { kind: "user" } }),
      rename: (_session: unknown, title: string) => {
        calls.push("titles.rename");
        renames.push({ title });
      },
    },
    sessionController: {
      agents:
        options?.modelStyle === "legacy-controller"
          ? {
              selectForNextRequest(_agent: unknown, sel: unknown) {
                calls.push("controller.selectForNextRequest");
                modelSelections.push(sel);
              },
            }
          : {},
      async fork({ sessionId, atSeq }: { sessionId: string; atSeq: number }) {
        calls.push(`controller.fork:${sessionId}@${atSeq}`);
        agentsMap.set("session-child", childAgent);
        return { sessionId: "session-child" };
      },
      async create(req: any) {
        calls.push(`controller.create:${req.workspaceId ?? req.cwd}`);
        agentsMap.set("session-child", childAgent);
        return { sessionId: "session-child" };
      },
    },
    workspaceRegistry: {
      list: () => [
        {
          id: "ws-1",
          sessionIds: ["session-parent"],
          async detachSession(sid: string) {
            detachCalls.push(sid);
          },
        },
      ],
      async archiveSession(sessionId: string, opts?: unknown) {
        calls.push("workspaceRegistry.archiveSession");
        archiveCalls.push({ sessionId, options: opts });
      },
    },
  };

  const ctx = new Context();
  for (const [key, val] of Object.entries(services)) {
    ctx.provide(key);
    (ctx as any)[key] = val;
  }

  return {
    ctx,
    calls,
    cancelArgs,
    archiveCalls,
    detachCalls,
    followups,
    modelSelections,
    renames,
    getInboxCleared: () => inboxCleared,
    getObservationDisposed: () => observationDisposed,
  };
}

test("PromptEditService cancels running source with { kind: 'user' }, clears inherited child inbox, and archives with { stopActivity: true }", async () => {
  const host = createMockHost({
    runningSource: true,
    childHasPendingInbox: true,
    modelStyle: "agent-model",
  });
  const fiber = host.ctx.plugin(PromptEditService);
  await new Promise((r) => setTimeout(r, 10));
  const svc = (host.ctx as any).promptEdit as PromptEditService;

  const outcome = await svc.resolve("session-parent", 5, "updated steer");
  assert.deepEqual(outcome, {
    ok: true,
    mode: "fork",
    childId: "session-child",
    oldSessionId: "session-parent",
  });

  // 1. Cancelled with valid AgentCancelCause { kind: 'user' } and awaited whenIdle before fork (#3)
  assert.deepEqual(host.cancelArgs, [{ cause: { kind: "user" }, opts: { keepInbox: true } }]);
  const cancelIdx = host.calls.indexOf("source.whenIdle");
  const forkIdx = host.calls.indexOf("controller.fork:session-parent@3");
  assert.ok(cancelIdx !== -1 && forkIdx > cancelIdx, "whenIdle must settle before fork");

  // 2. Inherited inbox cleared BEFORE followup so old steering message never re-executes (#2)
  assert.equal(host.getInboxCleared(), true);
  assert.ok(
    host.calls.indexOf("child.inbox.clear") < host.calls.indexOf("child.followup"),
    "child.inbox.clear must precede child.followup",
  );

  // 3. Model + reasoningEffort restored via 0.2.2+/0.2.3+ agent.model.select (#7)
  assert.deepEqual(host.modelSelections, [
    { provider: "openai", model: "gpt-5", reasoningEffort: "high" },
  ]);

  // 4. User-pinned title preserved (#6)
  assert.deepEqual(host.renames, [{ title: "Pinned Name" }]);

  // 5. Detach/archive uses { stopActivity: true } and NEVER calls detachSession (#3)
  const detached = await svc.detach("session-parent");
  assert.deepEqual(detached, { ok: true });
  assert.deepEqual(host.archiveCalls, [
    { sessionId: "session-parent", options: { stopActivity: true } },
  ]);
  assert.deepEqual(host.detachCalls, []);

  // 6. Observations and timers disposed cleanly (#8)
  assert.equal(host.getObservationDisposed(), 2);
  await fiber.dispose();
});

test("PromptEditService does not cancel running source agent when target seq does not exist", async () => {
  const host = createMockHost({ runningSource: true });
  const fiber = host.ctx.plugin(PromptEditService);
  await new Promise((r) => setTimeout(r, 10));
  const svc = (host.ctx as any).promptEdit as PromptEditService;

  const res = await svc.resolve("session-parent", 999, "bad seq");
  assert.equal(res.ok, false);
  assert.deepEqual(host.cancelArgs, []);
  await fiber.dispose();
});

test("TYPERT host descriptors expose both create() factory and schema instance", () => {
  assert.equal(TYPERT.package, "dsh-prompt-edit");
  assert.equal(TYPERT.invocations.length, 2);
  for (const inv of TYPERT.invocations) {
    assert.equal(typeof inv.result.create, "function");
    assert.equal(inv.result.create(), inv.result.schema);
    for (const param of inv.parameters) {
      assert.equal(typeof param.codec.create, "function");
      assert.equal(param.codec.create(), param.codec.schema);
    }
  }
});
