import {
  DETACH_ID,
  PACKAGE_NAME,
  RESOLVE_ID,
  SERVICE_KEY,
  isRecord,
  parseDetachOutcome,
  parseNonEmptyString,
  parseResolveOutcome,
  parseSeq,
  parseString,
} from "../wire.ts";
import { ImeLatchGuard } from "./ime.ts";
import {
  DICTIONARIES,
  LOCALE_NS,
  resolveActiveLocale,
  translateKey,
  type PromptEditLocaleKey,
} from "./locales.ts";
import { mountPromptEditStyles } from "./styles.ts";

declare const require: (id: string) => any;

const React = require("react");

function tryRequirePrimitives(): any {
  for (const id of [
    "@deepseek-ai/dsh-client-ui-primitives/client",
    "@deepseek-ai/dsh-client-ui-primitives",
  ]) {
    try {
      const mod = require(id);
      if (mod && typeof mod === "object") return mod;
    } catch {
      // optional in minimal environments / unit tests
    }
  }
  return null;
}

function clientCodec<T>(typeSymbol: string, parse: (value: unknown) => T) {
  const schema = { parse };
  return {
    mode: "strict" as const,
    typeSymbol,
    schema,
    create: () => schema,
  };
}

export const TYPERT_REMOTE = {
  package: PACKAGE_NAME,
  descriptors: [
    {
      id: RESOLVE_ID,
      service: SERVICE_KEY,
      namespace: SERVICE_KEY,
      method: "resolve",
      invocation: { kind: "direct" },
      parameters: [
        {
          name: "sessionId",
          wire: "sessionId",
          source: "json",
          codec: clientCodec("string", (v) => parseNonEmptyString(v, "sessionId")),
        },
        {
          name: "seq",
          wire: "seq",
          source: "json",
          codec: clientCodec("number", (v) => parseSeq(v, "seq")),
        },
        {
          name: "text",
          wire: "text",
          source: "json",
          codec: clientCodec("string", (v) => parseString(v, "text")),
        },
      ],
      result: clientCodec(`${RESOLVE_ID}:result`, parseResolveOutcome),
    },
    {
      id: DETACH_ID,
      service: SERVICE_KEY,
      namespace: SERVICE_KEY,
      method: "detach",
      invocation: { kind: "direct" },
      parameters: [
        {
          name: "sessionId",
          wire: "sessionId",
          source: "json",
          codec: clientCodec("string", (v) => parseNonEmptyString(v, "sessionId")),
        },
      ],
      result: clientCodec(`${DETACH_ID}:result`, parseDetachOutcome),
    },
  ],
};

export interface NormalizedAttachment {
  readonly type: "image" | "file";
  readonly image?: { readonly attachment: Record<string, unknown> };
  readonly file?: { readonly name?: string; readonly bytes?: number; readonly [key: string]: unknown };
  readonly raw: Record<string, unknown>;
}

export interface ParsedMessageParts {
  readonly text: string;
  readonly attachments: NormalizedAttachment[];
  readonly extraBlocks: unknown[];
}

export function parseContentParts(content: unknown): ParsedMessageParts {
  const texts: string[] = [];
  const attachments: NormalizedAttachment[] = [];
  const extraBlocks: unknown[] = [];

  if (typeof content === "string") {
    texts.push(content);
  } else if (Array.isArray(content)) {
    for (const block of content) {
      if (!isRecord(block)) continue;
      if (block.type === "text" && typeof block.text === "string") {
        texts.push(block.text);
      } else if (block.type === "image") {
        const att = isRecord(block.attachment) ? block.attachment : block;
        attachments.push({
          type: "image",
          image: { attachment: att },
          raw: block,
        });
      } else if (block.type === "file") {
        const att = isRecord(block.attachment) ? block.attachment : block;
        attachments.push({
          type: "file",
          file: att as { readonly name?: string; readonly bytes?: number },
          raw: block,
        });
      } else {
        extraBlocks.push(block);
      }
    }
  }

  return {
    text: texts.join(""),
    attachments,
    extraBlocks,
  };
}

function formatBytesFallback(bytes: unknown): string {
  if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatClock(timestamp: unknown): string | null {
  if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) return null;
  try {
    const date = new Date(timestamp);
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, "0");
    const hm = `${pad(date.getHours())}:${pad(date.getMinutes())}`;
    if (
      date.getFullYear() === now.getFullYear() &&
      date.getMonth() === now.getMonth() &&
      date.getDate() === now.getDate()
    ) {
      return hm;
    }
    return `${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${hm}`;
  } catch {
    return null;
  }
}

async function writeClipboard(text: string): Promise<boolean> {
  const primitives = tryRequirePrimitives();
  if (primitives && typeof primitives.writeClipboard === "function") {
    try {
      return Boolean(await primitives.writeClipboard(text));
    } catch {
      // fall through
    }
  }
  if (typeof navigator !== "undefined" && navigator.clipboard && navigator.clipboard.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // fall through
    }
  }
  if (typeof document === "undefined" || !document.body) return false;
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    el.style.left = "-9999px";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  } catch {
    return false;
  }
}

const CopyIcon = () =>
  React.createElement(
    "svg",
    {
      width: 15,
      height: 15,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    React.createElement("rect", { x: 9, y: 9, width: 13, height: 13, rx: 2, ry: 2 }),
    React.createElement("path", { d: "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" }),
  );

const PencilIcon = () =>
  React.createElement(
    "svg",
    {
      width: 15,
      height: 15,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    React.createElement("path", { d: "M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z" }),
  );

const CheckIcon = () =>
  React.createElement(
    "svg",
    {
      width: 15,
      height: 15,
      viewBox: "0 0 24 24",
      fill: "none",
      stroke: "currentColor",
      strokeWidth: 2,
      strokeLinecap: "round",
      strokeLinejoin: "round",
      "aria-hidden": "true",
    },
    React.createElement("polyline", { points: "20 6 9 17 4 12" }),
  );

function renderEditAttachments(
  items: readonly NormalizedAttachment[],
  t: (k: PromptEditLocaleKey) => string,
) {
  if (items.length === 0) return null;
  const primitives = tryRequirePrimitives();
  return React.createElement(
    "div",
    { className: "dsh-pe-attachments", "data-message-attachments": "true" },
    items.map((att, idx) => {
      const isImg = att.type === "image";
      const metaObj = isImg ? att.image?.attachment : att.file;
      const defaultLabel = isImg ? t("imageAttachment") : t("fileAttachment");
      const name =
        metaObj && typeof metaObj.name === "string" && metaObj.name.length > 0
          ? metaObj.name
          : defaultLabel;
      const FileIcon = !isImg && primitives?.FileTypeIcon ? primitives.FileTypeIcon : null;
      return React.createElement(
        "span",
        {
          key: `${att.type}:${idx}`,
          className: "dsh-pe-file-card",
          "data-editing": "true",
          title: `${name} (${t("editPreserved")})`,
        },
        FileIcon
          ? React.createElement(FileIcon, { path: name, className: "dsh-pe-file-icon" })
          : isImg
            ? "📷"
            : "📄",
        React.createElement(
          "span",
          { className: "dsh-pe-file-body" },
          React.createElement("span", { className: "dsh-pe-file-name" }, `${name} ✓`),
        ),
      );
    }),
  );
}

function renderReadContent(
  props: any,
  parts: ParsedMessageParts,
  t: (k: PromptEditLocaleKey) => string,
) {
  const data = (props.node && props.node.data) || {};
  const referenceLabels: string[] | undefined = Array.isArray(data.referenceLabels)
    ? data.referenceLabels
    : undefined;
  const skillNames: string[] | undefined = Array.isArray(data.skillNames)
    ? data.skillNames
    : undefined;

  // DSH 0.2.2+ / 0.2.3+: official UserContent factory slot preserves inline images,
  // FileTypeIcon cards, @file/@session//skill pills, JsonBlock, and data-text-interaction-source.
  if (typeof props.renderFactorySlot === "function") {
    const prepared = {
      text: parts.text,
      attachments: parts.attachments.map((att) =>
        att.type === "image"
          ? { type: "image" as const, image: att.image! }
          : { type: "file" as const, file: att.file! },
      ),
      extraBlocks: parts.extraBlocks,
      ...(referenceLabels === undefined ? {} : { referenceLabels }),
    };
    const facts = {
      ...(referenceLabels === undefined ? {} : { sessionLabels: referenceLabels }),
      ...(skillNames === undefined ? {} : { skillNames }),
    };
    let beforeDecoration = null;
    if (props.node?.kind === "user" && typeof props.renderSlotChain === "function") {
      try {
        beforeDecoration = props.renderSlotChain(
          "conversation.chat.user.before",
          { source: data.source, kind: props.node.kind },
          { fallback: null },
        );
      } catch {
        beforeDecoration = null;
      }
    }
    return React.createElement(
      React.Fragment,
      null,
      beforeDecoration,
      props.renderFactorySlot("conversation.chat.user.content", {
        content: prepared,
        loadImage: props.loadImage,
        facts,
        interactive: true,
      }),
    );
  }

  // DSH 0.2.0-rc.x: render inline images via props.renderMessageImages + primitives
  const primitives = tryRequirePrimitives();
  const compactImages = parts.attachments.length > 1;
  const showBubble = parts.text !== "" || parts.extraBlocks.length > 0;
  const renderedText =
    primitives && typeof primitives.projectUserText === "function"
      ? primitives.projectUserText(
          parts.text,
          referenceLabels || [],
          skillNames || [],
          "skill",
          { openFile: props.openFile, openSkill: props.openSkill },
        )
      : parts.text;

  return React.createElement(
    "div",
    { className: "dsh-pe-stack" },
    parts.attachments.length > 0
      ? React.createElement(
          "div",
          { className: "dsh-pe-attachments", "data-message-attachments": "true" },
          parts.attachments.map((att, index) => {
            if (att.type === "image" && typeof props.renderMessageImages === "function") {
              return React.createElement(
                React.Fragment,
                { key: `image:${index}` },
                props.renderMessageImages({
                  images: [att.image],
                  align: "end",
                  compact: compactImages,
                }),
              );
            }
            const fileObj = (att.type === "image" ? att.image?.attachment : att.file) || {};
            const fileName =
              typeof fileObj.name === "string" && fileObj.name.length > 0
                ? fileObj.name
                : att.type === "image"
                  ? t("imageAttachment")
                  : t("fileAttachment");
            const ext =
              primitives && typeof primitives.fileExtension === "function"
                ? String(primitives.fileExtension(fileName) || "")
                    .toUpperCase()
                    .slice(0, 8)
                : "";
            const sizeStr =
              primitives && typeof primitives.fileSizeText === "function" && typeof fileObj.bytes === "number"
                ? primitives.fileSizeText(fileObj.bytes)
                : formatBytesFallback(fileObj.bytes);
            const metaLine = [ext, sizeStr].filter(Boolean).join(" ");
            const FileIcon =
              att.type === "file" && primitives?.FileTypeIcon ? primitives.FileTypeIcon : null;

            return React.createElement(
              "span",
              {
                key: `${att.type}:${index}`,
                className: "dsh-pe-file-card",
                title: fileName,
              },
              FileIcon
                ? React.createElement(FileIcon, { path: fileName, className: "dsh-pe-file-icon" })
                : att.type === "image"
                  ? "📷"
                  : "📄",
              React.createElement(
                "span",
                { className: "dsh-pe-file-body" },
                React.createElement("span", { className: "dsh-pe-file-name" }, fileName),
                metaLine
                  ? React.createElement("span", { className: "dsh-pe-file-meta" }, metaLine)
                  : null,
              ),
            );
          }),
        )
      : null,
    showBubble
      ? React.createElement(
          "div",
          {
            className: "dsh-pe-bubble",
            "data-message-bubble": "",
            "data-text-interaction-source": "",
          },
          renderedText,
          parts.extraBlocks.map((block, idx) =>
            primitives?.JsonBlock
              ? React.createElement(primitives.JsonBlock, {
                  key: `extra:${idx}`,
                  label: t("extraBlock"),
                  payload: block,
                  truncatedLabel: (total: number) => `… (${total})`,
                })
              : React.createElement("pre", { key: `extra:${idx}` }, JSON.stringify(block, null, 2)),
          ),
        )
      : null,
    referenceLabels && referenceLabels.length > 0
      ? React.createElement(
          "div",
          { className: "dsh-pe-ref-summary" },
          referenceLabels.join(", "),
        )
      : null,
  );
}

export function createClientPlatformAdapter(ctx: any) {
  return {
    async openSession(sessionId: string): Promise<boolean> {
      // Lazy resolution at call time so late-mounting uiWorkspace & sessions are always found
      const sessions = ctx.get("sessions");
      const uiWorkspace = ctx.get("uiWorkspace");

      if (sessions) {
        const known = sessions.list?.getSnapshot?.()?.byId?.[sessionId];
        if (!known && typeof sessions.refresh === "function") {
          try {
            await sessions.refresh();
          } catch {
            // proceed to openSession attempt
          }
        }
      }

      if (uiWorkspace && typeof uiWorkspace.openSession === "function") {
        uiWorkspace.openSession(sessionId);
        return true;
      }

      return false;
    },

    navigateFallback(sessionId: string): void {
      if (typeof window === "undefined") return;
      try {
        window.localStorage?.setItem(
          "dsh.sessions.current",
          JSON.stringify({ sessionId }),
        );
      } catch {
        // storage unavailable
      }
      const url = new URL(window.location.href);
      url.searchParams.set("session", sessionId);
      window.location.href = url.toString();
    },
  };
}

function usePromptEditLocale(ctx: any): (key: PromptEditLocaleKey) => string {
  const subscribe = React.useCallback(
    (onStoreChange: () => void) => {
      if (ctx?.locale && typeof ctx.locale.subscribe === "function") {
        return ctx.locale.subscribe(onStoreChange);
      }
      return () => {};
    },
    [ctx],
  );

  const getSnapshot = React.useCallback(() => resolveActiveLocale(ctx), [ctx]);

  const activeLocale =
    typeof React.useSyncExternalStore === "function"
      ? React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      : resolveActiveLocale(ctx);

  return React.useCallback(
    (key: PromptEditLocaleKey) => translateKey(activeLocale, key),
    [activeLocale],
  );
}

export function PromptEditUserNode(props: any) {
  const { node, sessionId, resolve, detach, platform, localeCtx } = props;
  const t = usePromptEditLocale(localeCtx);

  const data = node && node.data;
  const content = data && data.content;
  const parts = React.useMemo(() => parseContentParts(content), [content]);
  const { text, attachments } = parts;

  const [editing, setEditing] = React.useState(false);
  const [draft, setDraft] = React.useState(text);
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState(null as string | null);
  const [copied, setCopied] = React.useState(false);

  const textareaRef = React.useRef(null as HTMLTextAreaElement | null);
  const mounted = React.useRef(true);
  const copyTimer = React.useRef(null as number | null);
  const imeGuardRef = React.useRef(null as ImeLatchGuard | null);
  if (imeGuardRef.current === null) {
    imeGuardRef.current = new ImeLatchGuard();
  }

  React.useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (copyTimer.current !== null) {
        clearTimeout(copyTimer.current);
        copyTimer.current = null;
      }
    };
  }, []);

  React.useEffect(() => {
    if (!editing) {
      setDraft(text);
    }
  }, [text, editing]);

  React.useEffect(() => {
    if (editing && textareaRef.current) {
      const ta = textareaRef.current;
      ta.style.height = "auto";
      ta.style.height = `${ta.scrollHeight}px`;
      ta.focus();
      const len = ta.value.length;
      ta.setSelectionRange(len, len);
    }
  }, [editing]);

  const handleInput = (e: any) => {
    const val = e.target.value;
    setDraft(val);
    e.target.style.height = "auto";
    e.target.style.height = `${e.target.scrollHeight}px`;
  };

  const copy = async () => {
    if (copied || copyTimer.current !== null) return;
    const ok = await writeClipboard(text);
    if (!mounted.current || !ok) return;
    setCopied(true);
    copyTimer.current = setTimeout(() => {
      copyTimer.current = null;
      if (mounted.current) setCopied(false);
    }, 1200) as unknown as number;
  };

  const begin = () => {
    setError(null);
    setDraft(text);
    setEditing(true);
  };

  const cancel = () => {
    setError(null);
    setDraft(text);
    setEditing(false);
  };

  const hasContent = draft.trim() !== "" || attachments.length > 0;
  const isChanged = hasContent && draft !== text;

  const confirmEdit = async () => {
    if (busy) return;
    if (typeof draft !== "string" || (draft.trim() === "" && attachments.length === 0)) {
      setError(t("emptyPrompt"));
      return;
    }
    const targetSeq =
      node && typeof node.anchorSeq === "number"
        ? node.anchorSeq
        : data && typeof data.seq === "number"
          ? data.seq
          : null;
    if (!sessionId || targetSeq === null) {
      setError(t("cannotLocate"));
      return;
    }
    if (typeof resolve !== "function") {
      setError(t("serviceUnavailable"));
      return;
    }

    setBusy(true);
    setError(null);
    try {
      const resolved = await resolve(targetSeq, draft);
      if (!resolved || resolved.ok !== true || resolved.value === undefined) {
        const detail = resolved && resolved.error;
        throw new Error((detail && (detail.message || detail)) || t("resolveError"));
      }
      const outcome = resolved.value;
      if (outcome.ok !== true) {
        throw new Error(outcome.error || t("resolveError"));
      }

      const childId = outcome.childId;
      if (!childId) throw new Error("No child session created");

      const openedSpa =
        platform && typeof platform.openSession === "function"
          ? await platform.openSession(childId)
          : false;

      if (outcome.oldSessionId && typeof detach === "function") {
        try {
          await detach(outcome.oldSessionId);
        } catch {
          // Host 15s fallback archive handles transient disconnect
        }
      }

      if (!openedSpa && platform && typeof platform.navigateFallback === "function") {
        platform.navigateFallback(childId);
      } else if (mounted.current) {
        setEditing(false);
      }
    } catch (e: any) {
      if (mounted.current) {
        setError(String((e && e.message) || e));
      }
    } finally {
      if (mounted.current) {
        setBusy(false);
      }
    }
  };

  const batchStart =
    node?.kind === "steering" && data?.batchStart === true ? "start" : undefined;

  if (editing) {
    const ime = imeGuardRef.current!;
    return React.createElement(
      "div",
      { className: "dsh-pe-row", "data-chat-steering-batch": batchStart },
      renderEditAttachments(attachments, t),
      React.createElement(
        "div",
        { className: "dsh-pe-edit-bubble" },
        React.createElement("textarea", {
          ref: textareaRef,
          className: "dsh-pe-textarea",
          value: draft,
          disabled: busy,
          onCompositionStart: ime.onCompositionStart,
          onCompositionEnd: ime.onCompositionEnd,
          onChange: handleInput,
          onKeyDown: (e: any) => {
            if (ime.isComposingEvent(e)) return;
            if (e.key === "Enter" && !e.altKey && (!e.shiftKey || e.metaKey || e.ctrlKey)) {
              e.preventDefault();
              if (!hasContent) {
                setError(t("emptyPrompt"));
              } else if (isChanged) {
                confirmEdit();
              } else {
                cancel();
              }
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancel();
            }
          },
        }),
      ),
      React.createElement(
        "div",
        { key: "edit-actions", className: "dsh-pe-edit-actions" },
        React.createElement(
          "button",
          {
            key: "btn-cancel",
            type: "button",
            className: "dsh-pe-cancel-btn",
            disabled: busy,
            onClick: cancel,
          },
          t("cancel"),
        ),
        React.createElement(
          "button",
          {
            key: "btn-update",
            type: "button",
            className: "dsh-pe-update-btn",
            "data-active": String(isChanged && !busy),
            disabled: busy || !isChanged,
            onClick: confirmEdit,
          },
          busy ? t("updating") : t("update"),
        ),
      ),
      error
        ? React.createElement("div", { key: "err", className: "dsh-pe-error", role: "alert" }, error)
        : null,
    );
  }

  const clockLabel = formatClock(data?.time);

  return React.createElement(
    "div",
    { className: "dsh-pe-row", "data-chat-steering-batch": batchStart },
    renderReadContent(props, parts, t),
    React.createElement(
      "div",
      { key: "normal-actions", className: "dsh-pe-actions" },
      clockLabel
        ? React.createElement("span", { key: "clock", className: "dsh-pe-time" }, clockLabel)
        : null,
      React.createElement(
        "button",
        {
          key: "btn-copy",
          type: "button",
          className: "dsh-pe-icon-btn",
          title: copied ? t("copied") : t("copy"),
          "aria-label": copied ? t("copied") : t("copy"),
          onClick: copy,
        },
        copied ? React.createElement(CheckIcon) : React.createElement(CopyIcon),
      ),
      React.createElement(
        "button",
        {
          key: "btn-pencil",
          type: "button",
          className: "dsh-pe-icon-btn",
          title: t("editPrompt"),
          "aria-label": t("editPrompt"),
          onClick: (e: any) => {
            if (e.currentTarget && typeof e.currentTarget.blur === "function") {
              e.currentTarget.blur();
            }
            begin();
          },
        },
        React.createElement(PencilIcon),
      ),
    ),
  );
}

export const inject = ["slots", "remote"];

export async function apply(ctx: any) {
  ctx.effect(() => mountPromptEditStyles(), "dsh-prompt-edit: styles");

  if (ctx?.locale && typeof ctx.locale.register === "function") {
    ctx.effect(() => {
      const disposers: Array<() => void> = [];
      for (const [lang, dict] of Object.entries(DICTIONARIES)) {
        try {
          const dispose = ctx.locale.register(LOCALE_NS, lang, dict);
          if (typeof dispose === "function") disposers.push(dispose);
        } catch {
          // ignore duplicate or unsupported locale tag
        }
      }
      return () => {
        for (const dispose of disposers) dispose();
      };
    }, "dsh-prompt-edit: locales");
  }

  const platform = createClientPlatformAdapter(ctx);

  let remote: any = undefined;
  try {
    const dispose = await ctx.remote.$mount(TYPERT_REMOTE);
    remote = ctx.get("remote.promptEdit");
    ctx.effect(() => async () => {
      remote = undefined;
      await dispose();
    }, "dsh-prompt-edit: remote");
  } catch (err) {
    console.error("dsh-prompt-edit: remote mount failed", err);
  }

  const api = () => {
    const r = remote || ctx.get("remote.promptEdit");
    if (r === undefined) throw new Error("promptEdit remote is not mounted yet");
    return r;
  };

  const registerChatNode = (key: "user" | "steering") =>
    ctx.slots.inject("conversation.chat.node", () =>
      ctx.slots.register(
        {
          name: "conversation.chat.node",
          key,
          priority: -1,
          inject: (sessionId: string) => ({
            sessionId,
            resolve: (seq: number, text: string) => api().resolve(sessionId, seq, text),
            detach: (sid: string) => api().detach(sid),
            platform,
            localeCtx: ctx,
          }),
        },
        PromptEditUserNode,
      ),
    );

  registerChatNode("user");
  registerChatNode("steering");
}
