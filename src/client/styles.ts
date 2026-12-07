import { PACKAGE_NAME } from "../wire.ts";

export const PROMPT_EDIT_CSS = [
  ".dsh-pe-row{display:flex;flex-direction:column;align-items:flex-end;gap:6px;min-width:0;width:100%;position:relative}",
  ".dsh-pe-row[data-chat-steering-batch=\"start\"]{margin-top:8px}",
  ".dsh-pe-stack{display:flex;flex-direction:column;align-items:flex-end;gap:8px;max-width:min(calc(var(--dsh-chat-content-width,748px) * .702),82%);min-width:0}",
  ".dsh-pe-attachments{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:6px;align-self:flex-end;margin-bottom:2px}",
  ".dsh-pe-file-card{display:inline-flex;align-items:center;gap:8px;padding:6px 10px;border-radius:12px;background:var(--dsw-alias-bg-layer-2,rgba(127,127,127,.1));border:1px solid var(--dsw-alias-border-l1,rgba(127,127,127,.22));max-width:260px;color:var(--dsw-alias-label-primary,inherit);font-size:12px;line-height:1.35;box-sizing:border-box}",
  ".dsh-pe-file-card[data-editing=\"true\"]{border-color:var(--dsw-alias-button-info-fill,#679efe);color:var(--dsw-alias-button-info-fill,#679efe)}",
  ".dsh-pe-file-icon{flex:none;width:16px;height:16px}",
  ".dsh-pe-file-body{display:flex;flex-direction:column;min-width:0}",
  ".dsh-pe-file-name{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:500}",
  ".dsh-pe-file-meta{font-size:11px;color:var(--dsw-alias-label-tertiary,#8b9098)}",
  ".dsh-pe-bubble{max-width:min(640px,100%);background:var(--dsw-specific-bubble,var(--dsw-alias-bg-module-platform,rgba(127,127,127,.14)));border-radius:var(--dsw-radius-xl,20px);padding:10px 16px;white-space:pre-wrap;word-break:break-word;color:var(--dsw-alias-label-primary,inherit);font-size:var(--dsh-content-font-size,14px);line-height:calc(22px + var(--dsh-content-font-delta,0px));box-sizing:border-box}",
  ".dsh-pe-ref-summary{font-size:12px;color:var(--dsw-alias-label-tertiary,#8b9098);align-self:flex-end;padding-right:4px}",
  // User action row — matches native DSH: latest user prompt stays visible; earlier user rows hover-reveal in 80ms
  ".dsh-pe-actions{height:calc(28px + var(--dsh-content-font-delta,0px));display:flex;align-items:center;gap:8px}",
  "@media (hover: hover){:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering]):has(~:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering])) .dsh-pe-actions{opacity:0;transition:opacity 80ms}:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering]):has(~:is([data-chat-flow-kind=user],[data-chat-flow-kind=steering])):is(:hover,:focus-within) .dsh-pe-actions{opacity:1}}",
  ".dsh-pe-time{font-size:var(--dsh-content-font-size-secondary,13px);line-height:calc(24px + var(--dsh-content-font-delta,0px));color:var(--dsw-alias-label-tertiary,#8b9098);white-space:nowrap;padding-right:12px;font-variant-numeric:tabular-nums;user-select:none}",
  ".dsh-pe-icon-btn{appearance:none;border:none;background:transparent;color:var(--dsw-alias-label-tertiary,#8b9098);width:calc(28px + var(--dsh-content-font-delta,0px));height:calc(28px + var(--dsh-content-font-delta,0px));border-radius:var(--dsw-radius-sm,8px);display:inline-flex;align-items:center;justify-content:center;cursor:pointer;padding:6px;margin:0}",
  ".dsh-pe-icon-btn svg{width:calc(15px + var(--dsh-content-font-delta,0px));height:calc(15px + var(--dsh-content-font-delta,0px));flex:none}",
  ".dsh-pe-icon-btn:hover{color:var(--dsw-alias-label-secondary,inherit);background:var(--dsw-alias-interactive-bg-hover,rgba(127,127,127,.16))}",
  ".dsh-pe-icon-btn:focus-visible{outline:var(--dsw-focus-ring-width,1.5px) solid var(--dsw-focus-ring-color,var(--dsw-alias-state-business-primary,#679efe));outline-offset:1px}",
  ".dsh-pe-edit-bubble{width:min(640px,100%);border:1.5px solid var(--dsw-alias-button-info-fill,#679efe);border-radius:var(--dsw-radius-xl,20px);padding:12px 18px;background:var(--dsw-specific-bubble,var(--dsw-alias-bg-module-platform,rgba(127,127,127,.14)));box-sizing:border-box;display:flex;flex-direction:column}",
  ".dsh-pe-textarea{width:100%;box-sizing:border-box;resize:none;min-height:48px;background:transparent;color:var(--dsw-alias-label-primary,inherit);border:none;outline:none;font-family:inherit;font-size:var(--dsh-content-font-size,14px);line-height:calc(22px + var(--dsh-content-font-delta,0px));padding:0;margin:0}",
  ".dsh-pe-edit-actions{display:flex;align-items:center;justify-content:flex-end;gap:10px;margin-top:8px;padding-right:4px;align-self:flex-end}",
  ".dsh-pe-error{font-size:12px;color:var(--dsw-alias-state-error-primary,#ef4444);margin-top:4px;align-self:flex-end;padding-right:4px}",
  "@media (prefers-reduced-motion: reduce){.dsh-pe-actions{transition:none}}",
].join("\n");

export function mountPromptEditStyles(): () => void {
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
