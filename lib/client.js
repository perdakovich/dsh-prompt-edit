// Generated from src/ by build.js — do not edit directly.
window.__ModuleLoader__.load({
  id: "dsh-prompt-edit",
  factory: (require) => {
    const module = { exports: {} };
    const exports = module.exports;

  // --- src/wire.ts ---
  const PACKAGE_NAME = "dsh-prompt-edit";
  const SERVICE_KEY = "promptEdit";
  const RESOLVE_ID = "dsh-prompt-edit#promptEdit/resolve";
  const DETACH_ID = "dsh-prompt-edit#promptEdit/detach";

  function isRecord(value         )                                   {
    return typeof value === "object" && value !== null && !Array.isArray(value);
  }

  function parseNonEmptyString(value         , label        )         {
    if (typeof value !== "string" || value.length === 0) {
      throw new TypeError(`${label} must be a non-empty string`);
    }
    return value;
  }

  function parseString(value         , label        )         {
    if (typeof value !== "string") {
      throw new TypeError(`${label} must be a string`);
    }
    return value;
  }

  function parseSeq(value         , label = "seq")         {
    if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
      throw new TypeError(`${label} must be a non-negative number`);
    }
    return Math.floor(value);
  }

  function parseResolveOutcome(value         )                 {
    if (!isRecord(value) || typeof value.ok !== "boolean") {
      throw new TypeError("resolve result must be an object with boolean ok");
    }
    if (value.ok === true) {
      if (value.mode !== "fork" && value.mode !== "fresh") {
        throw new TypeError("resolve result mode must be fork or fresh");
      }
      return {
        ok: true,
        mode: value.mode,
        childId: parseNonEmptyString(value.childId, "childId"),
        oldSessionId: parseNonEmptyString(value.oldSessionId, "oldSessionId"),
      };
    }
    return {
      ok: false,
      error: parseString(value.error, "error"),
    };
  }

  function parseDetachOutcome(value         )                {
    if (!isRecord(value) || typeof value.ok !== "boolean") {
      throw new TypeError("detach result must be an object with boolean ok");
    }
    if (value.ok === true) {
      return { ok: true };
    }
    return {
      ok: false,
      error: parseString(value.error, "error"),
    };
  }

  // --- src/client/ime.ts ---
  /**
   * IME composition guard with post-compositionend latch.
   * Prevents premature Enter submission or Escape cancellation while
   * confirming/dismissing CJK (Pinyin, Kana/Kanji, Hangul) candidate popups.
   */
  class ImeLatchGuard {
            composing = false;
            compositionEndedAt = -Infinity;
                     latchMs        ;

    constructor(latchMs = 15) {
      this.latchMs = latchMs;
    }

    onCompositionStart = ()       => {
      this.composing = true;
      this.compositionEndedAt = -Infinity;
    };

    onCompositionEnd = ()       => {
      this.composing = false;
      this.compositionEndedAt = Date.now();
    };

    isComposingEvent(event     )          {
      const native = (event && event.nativeEvent) || event;
      return (
        Boolean(native && native.isComposing) ||
        Boolean(event && event.isComposing) ||
        (native && (native.keyCode === 229 || native.which === 229)) ||
        (event && (event.keyCode === 229 || event.which === 229)) ||
        this.composing ||
        Date.now() - this.compositionEndedAt < this.latchMs
      );
    }
  }

  // --- src/client/locales.ts ---
  const LOCALE_NS = "promptEdit";

  const DICTIONARIES                                                      = {
    en: {
      editPrompt: "Edit prompt",
      copy: "Copy",
      copied: "Copied",
      cancel: "Cancel",
      update: "Update",
      updating: "Updating...",
      emptyPrompt: "Prompt cannot be empty",
      editPreserved: "preserved in edit",
      imageAttachment: "Image attachment",
      fileAttachment: "File attachment",
      serviceUnavailable: "Edit service unavailable",
      cannotLocate: "Cannot locate message position",
      resolveError: "Cannot resolve edit boundary",
      extraBlock: "Structured block",
    },
    zh: {
      editPrompt: "编辑提示词",
      copy: "复制",
      copied: "已复制",
      cancel: "取消",
      update: "更新",
      updating: "更新中...",
      emptyPrompt: "提示词不能为空",
      editPreserved: "编辑时保留",
      imageAttachment: "图片附件",
      fileAttachment: "文件附件",
      serviceUnavailable: "编辑服务不可用",
      cannotLocate: "无法定位消息位置",
      resolveError: "无法确定编辑边界",
      extraBlock: "结构化内容",
    },
    ja: {
      editPrompt: "プロンプトを編集",
      copy: "コピー",
      copied: "コピーしました",
      cancel: "キャンセル",
      update: "更新",
      updating: "更新中...",
      emptyPrompt: "プロンプトを入力してください",
      editPreserved: "編集時に保持されます",
      imageAttachment: "画像添付",
      fileAttachment: "ファイル添付",
      serviceUnavailable: "編集サービスを利用できません",
      cannotLocate: "メッセージの位置を特定できません",
      resolveError: "編集境界を解決できません",
      extraBlock: "構造化ブロック",
    },
    ru: {
      editPrompt: "Редактировать промпт",
      copy: "Копировать",
      copied: "Скопировано",
      cancel: "Отмена",
      update: "Обновить",
      updating: "Обновление...",
      emptyPrompt: "Промпт не может быть пустым",
      editPreserved: "сохраняется при редактировании",
      imageAttachment: "Изображение",
      fileAttachment: "Файл",
      serviceUnavailable: "Сервис редактирования недоступен",
      cannotLocate: "Не удалось определить позицию сообщения",
      resolveError: "Ошибка определения границы редактирования",
      extraBlock: "Блок данных",
    },
  };

  function normalizeLocaleTag(raw                           )         {
    if (!raw || typeof raw !== "string") return "";
    const cleaned = raw.toLowerCase().trim();
    if (cleaned in DICTIONARIES) return cleaned;
    const base = cleaned.split(/[-_]/)[0] || "";
    return base in DICTIONARIES ? base : "";
  }

  function resolveActiveLocale(ctx     )         {
    try {
      const snap =
        ctx?.locale && typeof ctx.locale.getSnapshot === "function"
          ? ctx.locale.getSnapshot()
          : ctx?.locale;
      const active = normalizeLocaleTag(snap?.active);
      if (active && active !== "en") return active;
      if (typeof navigator !== "undefined" && typeof navigator.language === "string") {
        const nav = normalizeLocaleTag(navigator.language);
        // If DSH stays on default English because no ru language-pack is installed, honor browser ru
        if (active === "en" && nav === "ru") return "ru";
        if (!active && nav) return nav;
      }
      if (active) return active;
    } catch {
      // ignore locale probe failure
    }
    return "en";
  }

  function translateKey(locale        , key                     )         {
    const dict = DICTIONARIES[locale] || DICTIONARIES.en;
    return dict[key] || DICTIONARIES.en[key] || key;
  }

  // --- src/client/styles.ts ---
  const PROMPT_EDIT_CSS = [
    ".dsh-pe-row{display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:0;width:100%;position:relative}",
    ".dsh-pe-row[data-chat-steering-batch=\"start\"]{margin-top:8px}",
    ".dsh-pe-stack{display:flex;flex-direction:column;align-items:flex-end;gap:6px;max-width:min(640px,100%);min-width:0}",
    ".dsh-pe-attachments{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;align-self:flex-end;margin-bottom:2px}",
    ".dsh-pe-file-card{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.22));max-width:260px;color:var(--dsw-alias-label-primary,inherit);font-size:12px;line-height:1.35;box-sizing:border-box}",
    ".dsh-pe-file-card[data-editing=\"true\"]{border-color:var(--dsw-alias-button-info-fill,#679efe);color:var(--dsw-alias-button-info-fill,#679efe)}",
    ".dsh-pe-file-icon{flex:none;width:16px;height:16px}",
    ".dsh-pe-file-body{display:flex;flex-direction:column;min-width:0}",
    ".dsh-pe-file-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}",
    ".dsh-pe-file-meta{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b9098)}",
    ".dsh-pe-bubble{max-width:min(640px,100%);background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.14));border-radius:20px;padding:10px 18px;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary,inherit);font-size:15px;line-height:1.6;box-sizing:border-box}",
    ".dsh-pe-ref-summary{font-size:12px;color:var(--dsw-alias-label-tertiary,#8b9098);align-self:flex-end;padding-right:4px}",
    ".dsh-pe-actions{display:flex;align-items:center;gap:6px;margin-top:2px;padding-right:4px;opacity:.42;transition:opacity .15s ease}",
    ".dsh-pe-row:hover .dsh-pe-actions,.dsh-pe-row:focus-within .dsh-pe-actions{opacity:1}",
    ".dsh-pe-time{font-size:12px;line-height:1;color:var(--dsw-alias-label-tertiary,#8b9098);margin-right:2px;font-variant-numeric:tabular-nums;user-select:none}",
    ".dsh-pe-icon-btn{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-tertiary,#8b9098);width:28px;height:28px;border-radius:50%;display:inline-flex;align-items:center;justify-content:center;cursor:pointer;transition:background .15s ease,color .15s ease;padding:0}",
    ".dsh-pe-icon-btn:hover,.dsh-pe-icon-btn:focus-visible{color:var(--dsw-alias-label-primary,inherit);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));outline:none}",
    ".dsh-pe-edit-bubble{width:min(640px,100%);border:1.5px solid var(--dsw-alias-button-info-fill,#679efe);border-radius:24px;padding:12px 18px;background:var(--dsw-alias-bg-module-platform,rgba(127,127,127,.14));box-sizing:border-box;display:flex;flex-direction:column}",
    ".dsh-pe-textarea{width:100%;box-sizing:border-box;resize:none;min-height:48px;background:transparent;color:var(--dsw-alias-label-primary,inherit);border:none;outline:none;font-family:inherit;font-size:15px;line-height:1.6;padding:0;margin:0}",
    ".dsh-pe-edit-actions{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:8px;padding-right:4px;align-self:flex-end}",
    ".dsh-pe-cancel-btn{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-secondary,inherit);font-size:14px;font-weight:500;cursor:pointer;padding:8px 16px;border-radius:18px;height:36px;display:inline-flex;align-items:center;justify-content:center;transition:background .15s ease,color .15s ease}",
    ".dsh-pe-cancel-btn:hover:not(:disabled),.dsh-pe-cancel-btn:focus-visible:not(:disabled){background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16));color:var(--dsw-alias-label-primary,inherit);outline:none}",
    ".dsh-pe-cancel-btn:disabled{opacity:.5;cursor:not-allowed}",
    ".dsh-pe-update-btn{appearance:none;border:none;font-size:14px;border-radius:18px;height:36px;padding:8px 22px;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;transition:filter .15s ease,background .15s ease}",
    ".dsh-pe-update-btn[data-active=\"true\"]{background:var(--dsw-alias-button-info-fill,#679efe);color:#ffffff;font-weight:600;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.18)}",
    ".dsh-pe-update-btn[data-active=\"false\"]{background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.14));color:var(--dsw-alias-label-tertiary,#8b9098);font-weight:500;cursor:not-allowed;opacity:.65}",
    ".dsh-pe-update-btn[data-active=\"true\"]:hover:not(:disabled),.dsh-pe-update-btn[data-active=\"true\"]:focus-visible:not(:disabled){filter:brightness(1.1);outline:none}",
    ".dsh-pe-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#ef4444);margin-top:4px;align-self:flex-end;padding-right:4px}",
    "@media (prefers-reduced-motion: reduce){.dsh-pe-actions,.dsh-pe-icon-btn,.dsh-pe-cancel-btn,.dsh-pe-update-btn{transition:none}}",
  ].join("\n");

  function mountPromptEditStyles()             {
    if (typeof document === "undefined" || !document.head) {
      return () => {};
    }
    const styleEl = document.createElement("style");
    styleEl.dataset.plugin = PACKAGE_NAME;
    styleEl.textContent = PROMPT_EDIT_CSS;
    document.head.appendChild(styleEl);
    return () => {
      styleEl.remove();
    };
  }

  // --- src/client/index.ts ---
  const React = require("react");

  function tryRequirePrimitives()      {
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

  function clientCodec   (typeSymbol        , parse                       ) {
    const schema = { parse };
    return {
      mode: "strict"         ,
      typeSymbol,
      schema,
      create: () => schema,
    };
  }

  const TYPERT_REMOTE = {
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

  function parseContentParts(content         )                     {
    const texts           = [];
    const attachments                         = [];
    const extraBlocks            = [];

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
            file: att                                                       ,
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

  function formatBytesFallback(bytes         )         {
    if (typeof bytes !== "number" || !Number.isFinite(bytes) || bytes < 0) return "";
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }

  function formatClock(timestamp         )                {
    if (typeof timestamp !== "number" || !Number.isFinite(timestamp) || timestamp <= 0) return null;
    try {
      const date = new Date(timestamp);
      const now = new Date();
      const pad = (n        ) => String(n).padStart(2, "0");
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

  async function writeClipboard(text        )                   {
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
    items                                 ,
    t                                    ,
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
    props     ,
    parts                    ,
    t                                    ,
  ) {
    const data = (props.node && props.node.data) || {};
    const referenceLabels                       = Array.isArray(data.referenceLabels)
      ? data.referenceLabels
      : undefined;
    const skillNames                       = Array.isArray(data.skillNames)
      ? data.skillNames
      : undefined;

    // DSH 0.2.2+ / 0.2.3+: official UserContent factory slot preserves inline images,
    // FileTypeIcon cards, @file/@session//skill pills, JsonBlock, and data-text-interaction-source.
    if (typeof props.renderFactorySlot === "function") {
      const prepared = {
        text: parts.text,
        attachments: parts.attachments.map((att) =>
          att.type === "image"
            ? { type: "image"         , image: att.image  }
            : { type: "file"         , file: att.file  },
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
                    truncatedLabel: (total        ) => `… (${total})`,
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

  function createClientPlatformAdapter(ctx     ) {
    return {
      async openSession(sessionId        )                   {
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

      navigateFallback(sessionId        )       {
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

  function usePromptEditLocale(ctx     )                                       {
    const subscribe = React.useCallback(
      (onStoreChange            ) => {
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
      (key                     ) => translateKey(activeLocale, key),
      [activeLocale],
    );
  }

  function PromptEditUserNode(props     ) {
    const { node, sessionId, resolve, detach, platform, localeCtx } = props;
    const t = usePromptEditLocale(localeCtx);

    const data = node && node.data;
    const content = data && data.content;
    const parts = React.useMemo(() => parseContentParts(content), [content]);
    const { text, attachments } = parts;

    const [editing, setEditing] = React.useState(false);
    const [draft, setDraft] = React.useState(text);
    const [busy, setBusy] = React.useState(false);
    const [error, setError] = React.useState(null                 );
    const [copied, setCopied] = React.useState(false);

    const textareaRef = React.useRef(null                              );
    const mounted = React.useRef(true);
    const copyTimer = React.useRef(null                 );
    const imeGuardRef = React.useRef(null                        );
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

    const handleInput = (e     ) => {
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
      }, 1200)                     ;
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
      } catch (e     ) {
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
      const ime = imeGuardRef.current ;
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
            onKeyDown: (e     ) => {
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
            onClick: (e     ) => {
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

  const inject = ["slots", "remote"];

  async function apply(ctx     ) {
    ctx.effect(() => mountPromptEditStyles(), "dsh-prompt-edit: styles");

    if (ctx?.locale && typeof ctx.locale.register === "function") {
      ctx.effect(() => {
        const disposers                    = [];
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

    let remote      = undefined;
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

    const registerChatNode = (key                     ) =>
      ctx.slots.inject("conversation.chat.node", () =>
        ctx.slots.register(
          {
            name: "conversation.chat.node",
            key,
            priority: -1,
            inject: (sessionId        ) => ({
              sessionId,
              resolve: (seq        , text        ) => api().resolve(sessionId, seq, text),
              detach: (sid        ) => api().detach(sid),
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

    exports.apply = apply;
    exports.inject = inject;
    exports.TYPERT_REMOTE = TYPERT_REMOTE;
    exports.PromptEditUserNode = PromptEditUserNode;
    exports.createClientPlatformAdapter = createClientPlatformAdapter;
    exports.parseContentParts = parseContentParts;
    exports.ImeLatchGuard = ImeLatchGuard;
    return module.exports;
  },
});
