import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));

function loadClientBundle(customPrimitives?: unknown) {
  const source = readFileSync(join(ROOT, "lib/client.js"), "utf8");
  assert.equal(
    /^\s*(?:import|export)\b/m.test(source),
    false,
    "lib/client.js must never contain raw top-level ESM import/export",
  );

  let registered: any = null;
  const fakeReact = {
    Fragment: Symbol.for("react.fragment"),
    createElement: (type: unknown, props: unknown, ...children: unknown[]) => ({
      type,
      props: { ...(props as Record<string, unknown>), children },
    }),
    useState: <T,>(init: T) => [init, () => {}] as const,
    useEffect: () => {},
    useRef: <T,>(init: T) => ({ current: init }),
    useMemo: <T,>(fn: () => T) => fn(),
    useCallback: <T,>(fn: T) => fn,
    useSyncExternalStore: (_sub: unknown, getSnap: () => string) => getSnap(),
  };

  const sandbox = {
    window: {
      __ModuleLoader__: {
        load(entry: any) {
          registered = entry;
        },
      },
      location: { href: "http://127.0.0.1:3080/" },
      localStorage: {
        store: new Map<string, string>(),
        setItem(k: string, v: string) {
          this.store.set(k, v);
        },
        getItem(k: string) {
          return this.store.get(k) ?? null;
        },
      },
    },
    navigator: { language: "en-US" },
    console,
    URL,
    setTimeout,
    clearTimeout,
  };

  vm.runInNewContext(source, sandbox, { filename: "lib/client.js" });
  assert.ok(registered, "ModuleLoader.load must be called");
  assert.equal(registered.id, "dsh-prompt-edit");

  const defaultPrimitives = {
    Button: function ButtonStub() {},
    Tooltip: function TooltipStub() {},
    IconCopyOutlineRegular: function IconCopyStub() {},
    IconEditOutlineRegular: function IconEditStub() {},
    IconCheckOutlineRegular: function IconCheckStub() {},
    writeClipboard: async () => true,
  };
  const primitivesStub = customPrimitives
    ? { ...defaultPrimitives, ...(customPrimitives as Record<string, unknown>) }
    : defaultPrimitives;

  const requiredIds: string[] = [];
  const exports = registered.factory((id: string) => {
    requiredIds.push(id);
    if (id === "react") return fakeReact;
    if (id === "@deepseek-ai/dsh-client-ui-primitives") return primitivesStub;
    throw new Error(`Module not found: ${id}`);
  });

  return { exports, sandbox, requiredIds };
}

test("Client platform adapter resolves late-mounting uiWorkspace & refreshes unknown child session without reloading page (#1)", async () => {
  const { exports, sandbox } = loadClientBundle();
  const services = new Map<string, any>();
  const ctx = {
    get: (name: string) => services.get(name),
  };

  // Boot order reproduction: createClientPlatformAdapter runs BEFORE uiWorkspace or sessions exist!
  const platform = exports.createClientPlatformAdapter(ctx);
  assert.equal(ctx.get("uiWorkspace"), undefined);

  // Later in client startup, sessions and uiWorkspace become active:
  let refreshed = 0;
  const knownById: Record<string, unknown> = {};
  const openedSessions: string[] = [];

  services.set("sessions", {
    list: {
      getSnapshot: () => ({ byId: knownById }),
    },
    async refresh() {
      refreshed += 1;
      knownById["session-child-42"] = { id: "session-child-42" };
    },
  });
  services.set("uiWorkspace", {
    openSession(id: string) {
      if (!knownById[id]) {
        throw new Error(`sessions.retain: unknown session ${id}`);
      }
      openedSessions.push(id);
    },
  });

  const openedSpa = await platform.openSession("session-child-42");
  assert.equal(openedSpa, true);
  assert.equal(refreshed, 1, "must refresh sessions catalog before openSession when childId is not yet in byId");
  assert.deepEqual(openedSessions, ["session-child-42"]);
  assert.equal(
    sandbox.window.location.href,
    "http://127.0.0.1:3080/",
    "window.location.href must NOT reload when uiWorkspace is available",
  );
});

test("Fallback URL navigation pre-seeds dsh.sessions.current in localStorage for stock DSH (#1)", () => {
  const { exports, sandbox } = loadClientBundle();
  const platform = exports.createClientPlatformAdapter({ get: () => undefined });

  platform.navigateFallback("session-fallback-99");
  assert.equal(
    sandbox.window.localStorage.getItem("dsh.sessions.current"),
    JSON.stringify({ sessionId: "session-fallback-99" }),
  );
  assert.equal(
    sandbox.window.location.href,
    "http://127.0.0.1:3080/?session=session-fallback-99",
  );
});

test("Read-mode bubble delegates to conversation.chat.user.content on DSH 0.2.2+/0.2.3+ and preserves images & quote attributes on 0.2.0 (#4)", () => {
  const { exports } = loadClientBundle();

  // 1. DSH 0.2.2+ / 0.2.3+ path (renderFactorySlot available)
  let factoryCall: any = null;
  const v023Tree = exports.PromptEditUserNode({
    sessionId: "s-1",
    node: {
      kind: "user",
      anchorSeq: 3,
      data: {
        content: [
          { type: "image", attachment: { id: "img-1", name: "screen.png" } },
          { type: "text", text: "check @foo.ts" },
        ],
        referenceLabels: ["foo.ts"],
        skillNames: ["review"],
      },
    },
    loadImage: () => {},
    renderFactorySlot: (name: string, props: unknown) => {
      factoryCall = { name, props };
      return { type: "FactoryMock", props };
    },
  });
  assert.ok(factoryCall, "must invoke renderFactorySlot on DSH 0.2.2+");
  assert.equal(factoryCall.name, "conversation.chat.user.content");
  assert.equal(factoryCall.props.interactive, true);
  assert.equal(factoryCall.props.content.text, "check @foo.ts");
  assert.equal(factoryCall.props.content.attachments.length, 1);
  assert.deepEqual(JSON.parse(JSON.stringify(factoryCall.props.facts)), {
    sessionLabels: ["foo.ts"],
    skillNames: ["review"],
  });
  assert.ok(v023Tree);

  // 2. DSH 0.2.0 path with image-only prompt (no empty text bubble!)
  let renderedImages = 0;
  const v020ImageOnly = exports.PromptEditUserNode({
    sessionId: "s-1",
    node: {
      kind: "user",
      anchorSeq: 1,
      data: {
        content: [{ type: "image", attachment: { id: "img-only" } }],
      },
    },
    renderMessageImages: () => {
      renderedImages += 1;
      return { type: "InlineImage" };
    },
  });
  assert.equal(renderedImages, 1, "must render inline images via renderMessageImages on 0.2.0");
  const serialized = JSON.stringify(v020ImageOnly);
  assert.equal(
    serialized.includes("dsh-pe-bubble"),
    false,
    "image-only message must not render an empty text bubble",
  );

  // 3. DSH 0.2.0-rc.2 where renderFactorySlot wraps unregistered slot and renders options.fallback
  const v020UnregisteredFactory = exports.PromptEditUserNode({
    sessionId: "s-1",
    node: { kind: "user", anchorSeq: 2, data: { content: "hello 0.2.0-rc.2" } },
    renderFactorySlot: (_name: string, _props: unknown, opts?: { fallback?: unknown }) =>
      opts?.fallback ?? null,
  });
  const nullFactoryJson = JSON.stringify(v020UnregisteredFactory);
  assert.ok(nullFactoryJson.includes("dsh-pe-bubble"), "must pass bubble as options.fallback when factory slot is unregistered");
  assert.ok(nullFactoryJson.includes("hello 0.2.0-rc.2"));
});

test("ImeLatchGuard blocks Enter, Ctrl+Enter, and Escape during active IME composition and post-composition latch (#9)", async () => {
  const { exports } = loadClientBundle();
  const guard = new exports.ImeLatchGuard(25);

  assert.equal(guard.isComposingEvent({ nativeEvent: { isComposing: false }, keyCode: 13 }), false);
  assert.equal(guard.isComposingEvent({ nativeEvent: { isComposing: true }, keyCode: 13 }), true);
  assert.equal(guard.isComposingEvent({ nativeEvent: { isComposing: false }, keyCode: 229 }), true);

  guard.onCompositionStart();
  // Escape while dismissing pinyin candidate menu is blocked!
  assert.equal(guard.isComposingEvent({ key: "Escape", nativeEvent: { isComposing: false } }), true);

  guard.onCompositionEnd();
  // Immediately after compositionend (within latch window), trailing Enter is still blocked
  assert.equal(guard.isComposingEvent({ key: "Enter", nativeEvent: { isComposing: false } }), true);

  await new Promise((r) => setTimeout(r, 35));
  assert.equal(guard.isComposingEvent({ key: "Enter", nativeEvent: { isComposing: false } }), false);
});

test("package.json declares valid SemVer/CalVer version, real client injections, and React 18/19 peer support", () => {
  const pkg = JSON.parse(readFileSync(join(ROOT, "package.json"), "utf8"));
  assert.match(
    pkg.version,
    /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/,
    "version must be strict SemVer without leading zeros (e.g. YYYY.M.D CalVer)",
  );
  assert.equal(
    pkg.dsh.client.inject.includes("@deepseek-ai/dsh-client-runtime"),
    false,
    "must not reference nonexistent @deepseek-ai/dsh-client-runtime",
  );
  assert.equal(
    pkg.dsh.client.inject.includes("@deepseek-ai/dsh-client-ui-workspace"),
    true,
    "must declare @deepseek-ai/dsh-client-ui-workspace",
  );
  assert.equal(pkg.peerDependencies.react, "^18.2.0 || ^19.0.0");
});

test("Client apply() activates cleanly under strict Cordis 4 Proxy (never touches un-injected ctx.locale property)", async () => {
  const { exports } = loadClientBundle();
  const registeredNodes: string[] = [];
  const localeService = {
    getSnapshot: () => ({ active: "ru" }),
    subscribe: () => () => {},
  };
  const remotePromptEdit = {
    resolve: async () => ({ ok: true }),
    detach: async () => ({ ok: true }),
  };

  const rawCtx: Record<string, any> = {
    slots: {
      inject(_slot: string, fn: () => any) {
        return fn();
      },
      register(meta: any) {
        registeredNodes.push(meta.key);
        return () => {};
      },
    },
    remote: {
      async $mount() {
        return async () => {};
      },
    },
    get(name: string) {
      if (name === "locale") return localeService;
      if (name === "remote.promptEdit") return remotePromptEdit;
      return undefined;
    },
    effect(fn: () => any) {
      return fn();
    },
  };

  const allowedProps = new Set([...exports.inject, "get", "effect", "then"]);
  const strictProxyCtx = new Proxy(rawCtx, {
    get(target, prop, receiver) {
      if (typeof prop === "symbol" || prop === "then") return Reflect.get(target, prop, receiver);
      if (!allowedProps.has(prop)) {
        throw new Error(`cannot get property "${prop}" without inject`);
      }
      return Reflect.get(target, prop, receiver);
    },
  });

  await exports.apply(strictProxyCtx);
  assert.deepEqual(registeredNodes, ["user", "steering"]);
  const tree = exports.PromptEditUserNode({
    sessionId: "s-1",
    localeCtx: strictProxyCtx,
    node: { kind: "user", anchorSeq: 1, data: { content: "привет" } },
  });
  assert.ok(JSON.stringify(tree).includes('"aria-label":"Редактировать"'));
});

test("User action buttons integrate native DSH Tooltip, Regular 1px icons, and sm rounded-square tokens without duplicate OS title", () => {
  const FakeTooltip = (props: any) => ({ type: "FakeTooltip", props });
  const FakeCopyIcon = () => ({ type: "FakeCopyIcon" });
  const FakeEditIcon = () => ({ type: "FakeEditIcon" });
  const FakeCheckIcon = () => ({ type: "FakeCheckIcon" });

  const { exports, requiredIds } = loadClientBundle({
    Tooltip: FakeTooltip,
    IconCopyOutlineRegular: FakeCopyIcon,
    IconEditOutlineRegular: FakeEditIcon,
    IconCheckOutlineRegular: FakeCheckIcon,
  });

  // Bare @deepseek-ai/dsh-client-ui-primitives must be requested FIRST (matching DSH staticModules seed)
  assert.equal(requiredIds[1], "@deepseek-ai/dsh-client-ui-primitives");
  assert.equal(requiredIds.includes("@deepseek-ai/dsh-client-ui-primitives/client"), false);

  const tree = exports.PromptEditUserNode({
    sessionId: "s-1",
    node: {
      kind: "user",
      anchorSeq: 2,
      data: { content: "hello native", time: 1700000000000 },
    },
  });

  const serialized = JSON.stringify(tree);
  assert.equal(serialized.includes('"title":'), false, "must omit HTML title when Tooltip is mounted");

  const actionsDiv = tree.props.children[1];
  const tooltipWrappers = actionsDiv.props.children.filter(Boolean).slice(1);
  assert.equal(tooltipWrappers.length, 2);
  assert.equal(tooltipWrappers[0].type, FakeTooltip);
  assert.equal(tooltipWrappers[0].props.side, "bottom");
  assert.equal(tooltipWrappers[1].type, FakeTooltip);
  assert.equal(tooltipWrappers[1].props.side, "bottom");

  const cssSource = readFileSync(join(ROOT, "lib/client.js"), "utf8");
  assert.equal(cssSource.includes("border-radius:50%"), false, "user icon buttons must not use 50% circle radius");
  assert.equal(cssSource.includes("--dsh-content-line-height"), false, "must not reference nonexistent --dsh-content-line-height token");
  assert.ok(cssSource.includes("var(--dsw-radius-sm,8px)"));
  assert.ok(cssSource.includes("var(--dsh-content-font-delta,0px)"));
  assert.ok(cssSource.includes("data-chat-flow-kind=user"), "only non-final user rows should hover-reveal");
});
