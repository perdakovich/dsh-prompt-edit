// Generated from src/index.ts by build.js — do not edit directly.
import { TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import crypto from "node:crypto";
import {
  PACKAGE_NAME,
  SERVICE_KEY,
  computeEditPlan,

} from "./contract.js";

const ARCHIVE_FALLBACK_MS = 15_000;

export const name = PACKAGE_NAME;

export default class PromptEditService extends TypertRemoteService {
                   pendingArchives = new Map                                       ();
                   inFlight = new Set        ();
          disposed = false;

  constructor(ctx     ) {
    super(ctx, SERVICE_KEY);
    if (ctx && typeof ctx.effect === "function") {
      ctx.effect(() => {
        this.disposed = false;
        return () => {
          this.disposed = true;
          for (const timer of this.pendingArchives.values()) {
            clearTimeout(timer);
          }
          this.pendingArchives.clear();
        };
      }, "dsh-prompt-edit: pending-archives");
    }
  }

          logWarn(message        , err          )       {
    const detail = err instanceof Error ? err.message : err !== undefined ? String(err) : "";
    const text = detail ? `dsh-prompt-edit: ${message}: ${detail}` : `dsh-prompt-edit: ${message}`;
    if (this.ctx?.logger && typeof this.ctx.logger.warn === "function") {
      this.ctx.logger.warn(text);
    }
  }

  async resolve(sessionId        , seq        , text        )                          {
    if (
      typeof sessionId !== "string" ||
      sessionId.length === 0 ||
      typeof seq !== "number" ||
      !Number.isFinite(seq) ||
      seq < 0 ||
      typeof text !== "string"
    ) {
      return { ok: false, error: "Invalid parameters" };
    }

    if (this.inFlight.has(sessionId)) {
      return { ok: false, error: "Edit already in progress for this session" };
    }
    this.inFlight.add(sessionId);

    let observed                                  = undefined;
    try {
      const sessionQuery = this.ctx.get("sessionQuery");
      if (sessionQuery === undefined) {
        return { ok: false, error: "Session query service unavailable" };
      }

      const sessionController = this.ctx.get("sessionController");
      if (sessionController === undefined) {
        return { ok: false, error: "Session controller unavailable" };
      }

      // First inspect before cancelling to verify target exists without needlessly aborting on invalid seq
      observed = (await sessionQuery.observeSession(sessionId))                                   ;
      if (!observed || !Array.isArray(observed.events)) {
        return { ok: false, error: "Session not found or has no events" };
      }

      const agents = this.ctx.get("agents");
      const sourceAgent                        = agents ? agents.get(sessionId) : undefined;
      const titles = this.ctx.get("sessionTitle");
      let liveTitle                                = undefined;
      if (titles && typeof titles.get === "function" && sourceAgent?.session) {
        try {
          liveTitle = titles.get(sourceAgent.session);
        } catch (err) {
          this.logWarn("failed to read live session title", err);
        }
      }

      // Validate target & dry-run plan before cancelling an active turn
      const initialCheck = computeEditPlan(
        observed.events,
        seq,
        text,
        observed.header,
        observed.projections?.values,
        liveTitle,
      );
      if (!initialCheck.ok) {
        return initialCheck;
      }

      // If the source agent is currently running, cancel cleanly with valid AgentCancelCause
      // and wait for turn/end to flush before re-observing and forking.
      if (sourceAgent && sourceAgent.status === "running") {
        observed[Symbol.dispose]?.();
        observed = undefined;

        sourceAgent.cancel({ kind: "user" }, { keepInbox: true });
        if (typeof sourceAgent.whenIdle === "function") {
          await sourceAgent.whenIdle();
        }

        observed = (await sessionQuery.observeSession(sessionId))                                   ;
        if (!observed || !Array.isArray(observed.events)) {
          return { ok: false, error: "Session unavailable after cancellation" };
        }
      }

      const plan = computeEditPlan(
        observed.events,
        seq,
        text,
        observed.header,
        observed.projections?.values,
        liveTitle,
      );
      if (!plan.ok) {
        return plan;
      }

      const workspaceRegistry = this.ctx.get("workspaceRegistry");
      const workspace                            =
        workspaceRegistry && typeof workspaceRegistry.list === "function"
          ? workspaceRegistry.list().find((w               ) => w.sessionIds && w.sessionIds.includes(sessionId))
          : undefined;

      // Release read observation before SessionController opens its own observation/fork transaction
      observed[Symbol.dispose]?.();
      observed = undefined;

      let childId        ;
      if (plan.boundary !== null) {
        const forked = await sessionController.fork({
          sessionId,
          atSeq: plan.boundary,
        });
        childId = forked.sessionId;
      } else {
        const freshId = `session-${crypto.randomUUID()}`;
        const presetId =
          plan.agentPreset ??
          (sourceAgent?.session && this.ctx.get("agentPresets")?.presetForSession
            ? this.ctx.get("agentPresets").presetForSession(sourceAgent.session)
            : undefined);

        const created = await sessionController.create({
          sessionId: freshId,
          ...(workspace
            ? { workspaceId: workspace.id }
            : plan.cwd !== undefined
              ? { cwd: plan.cwd }
              : {}),
          ...(presetId !== undefined ? { agentPreset: presetId } : {}),
        });
        childId = created.sessionId;
      }

      const childAgent                        = agents ? agents.get(childId) : undefined;
      if (!childAgent) {
        return { ok: false, error: "Created child session agent is unavailable" };
      }

      // Restore session-scoped model & reasoningEffort without mutating global default settings
      if (plan.needsModelRestore && plan.modelSelection) {
        this.applySessionModel(sessionController, childAgent, plan.modelSelection);
      }

      // Preserve explicit user-renamed title on fresh Turn-1 rewrites (or post-boundary renames)
      if (plan.titleToApply) {
        if (titles && typeof titles.rename === "function" && childAgent.session) {
          try {
            titles.rename(childAgent.session, plan.titleToApply);
          } catch (err) {
            this.logWarn("failed to copy user session title", err);
          }
        } else if (typeof sessionController.rename === "function") {
          try {
            await sessionController.rename({ sessionId: childId, title: plan.titleToApply });
          } catch (err) {
            this.logWarn("failed to rename child session via controller", err);
          }
        }
      }

      // Critical: clear any inherited pending inbox entries (e.g. steering/followup splices
      // recorded before boundary whose claim occurred after boundary) so the unedited prompt
      // never executes alongside the edited prompt.
      if (childAgent.inbox?.hasPending && typeof childAgent.inbox.clear === "function") {
        childAgent.inbox.clear();
      }

      childAgent.followup({
        id: `msg-${crypto.randomUUID()}`,
        role: "user",
        content: plan.newContent,
        source: {
          kind: "user",
          ...(plan.clientTimeZone ? { clientTimeZone: plan.clientTimeZone } : {}),
        },
      });

      // Fallback archive in case client disconnects before calling detach
      this.scheduleArchive(sessionId);

      return {
        ok: true,
        mode: plan.mode,
        childId,
        oldSessionId: sessionId,
      };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logWarn("resolve failed", error);
      return { ok: false, error: msg };
    } finally {
      this.inFlight.delete(sessionId);
      if (observed && typeof observed[Symbol.dispose] === "function") {
        try {
          observed[Symbol.dispose]();
        } catch (err) {
          this.logWarn("failed to dispose session observation", err);
        }
      }
    }
  }

          applySessionModel(
    sessionController     ,
    childAgent           ,
    selection                    ,
  )       {
    try {
      // DSH 0.2.1-alpha.4+ / 0.2.2+ / 0.2.3+: Agent owns agent.model.select()
      if (childAgent.model && typeof childAgent.model.select === "function") {
        childAgent.model.select(selection);
        return;
      }
      // DSH 0.2.0-rc.x: SessionController.agents.selectForNextRequest() sets session-local model
      if (
        sessionController?.agents &&
        typeof sessionController.agents.selectForNextRequest === "function"
      ) {
        sessionController.agents.selectForNextRequest(childAgent, selection);
      }
    } catch (err) {
      this.logWarn("failed to restore session model selection", err);
    }
  }

  scheduleArchive(sessionId        )       {
    if (this.disposed) return;
    const existing = this.pendingArchives.get(sessionId);
    if (existing !== undefined) {
      clearTimeout(existing);
    }
    const timer = setTimeout(() => {
      this.pendingArchives.delete(sessionId);
      if (!this.disposed) {
        this.archive(sessionId).catch((err) => this.logWarn("scheduled archive failed", err));
      }
    }, ARCHIVE_FALLBACK_MS);
    if (typeof (timer       ).unref === "function") {
      (timer       ).unref();
    }
    this.pendingArchives.set(sessionId, timer);
  }

  async detach(sessionId        )                         {
    return this.archive(sessionId);
  }

  async archive(sessionId        )                         {
    try {
      if (typeof sessionId !== "string" || sessionId.length === 0) {
        return { ok: false, error: "Invalid sessionId" };
      }

      const pending = this.pendingArchives.get(sessionId);
      if (pending !== undefined) {
        clearTimeout(pending);
        this.pendingArchives.delete(sessionId);
      }

      const agents = this.ctx.get("agents");
      const agent                        = agents ? agents.get(sessionId) : undefined;
      if (agent && agent.status === "running") {
        agent.cancel({ kind: "user" });
        if (typeof agent.whenIdle === "function") {
          await agent.whenIdle();
        }
      }

      const workspaceRegistry = this.ctx.get("workspaceRegistry");
      if (workspaceRegistry && typeof workspaceRegistry.archiveSession === "function") {
        // stopActivity: true atomically records archival and stops active turns/subagents/jobs/schedules
        // while keeping workspace membership intact so Unarchive restores exact position.
        await workspaceRegistry.archiveSession(sessionId, { stopActivity: true });
      }

      return { ok: true };
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      this.logWarn("archive failed", error);
      return { ok: false, error: msg };
    }
  }
}
