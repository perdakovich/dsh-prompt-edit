import { PACKAGE_NAME } from "../wire.ts";

export const PROMPT_EDIT_CSS = [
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
