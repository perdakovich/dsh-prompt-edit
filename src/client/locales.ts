export const LOCALE_NS = "promptEdit";

export type PromptEditLocaleKey =
  | "editPrompt"
  | "copy"
  | "copied"
  | "cancel"
  | "update"
  | "updating"
  | "emptyPrompt"
  | "editPreserved"
  | "imageAttachment"
  | "fileAttachment"
  | "serviceUnavailable"
  | "cannotLocate"
  | "resolveError"
  | "extraBlock";

export const DICTIONARIES: Record<string, Record<PromptEditLocaleKey, string>> = {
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

export function normalizeLocaleTag(raw: string | undefined | null): string {
  if (!raw || typeof raw !== "string") return "";
  const cleaned = raw.toLowerCase().trim();
  if (cleaned in DICTIONARIES) return cleaned;
  const base = cleaned.split(/[-_]/)[0] || "";
  return base in DICTIONARIES ? base : "";
}

export function resolveActiveLocale(ctx: any): string {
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

export function translateKey(locale: string, key: PromptEditLocaleKey): string {
  const dict = DICTIONARIES[locale] || DICTIONARIES.en;
  return dict[key] || DICTIONARIES.en[key] || key;
}
