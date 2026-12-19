// 모듈 경계 규칙. 설명은 AGENTS.md 「경계 규칙」.

// 모듈별로 "가져와도 되는 다른 모듈". menu ← cart ← ordering ← payment 한 방향이다.
const MODULE_DEPENDENCIES = {
  auth: [],
  menu: ["auth"],
  cart: ["menu", "auth"],
  ordering: ["cart", "menu", "auth"],
  payment: ["ordering", "cart", "menu", "auth"],
  "order-tracking": ["ordering", "auth"],
  "admin-orders": ["ordering", "auth"],
  loyalty: ["auth"],
  demo: ["auth"],
};

const moduleDirection = Object.entries(MODULE_DEPENDENCIES).map(([name, allowed]) => ({
  name: "module-direction",
  comment: `${name} 모듈이 가져올 수 있는 모듈: ${allowed.join(", ") || "없음"}`,
  severity: "error",
  from: { path: `^src/modules/${name}/` },
  to: { path: "^src/modules/", pathNot: `^src/modules/(${[name, ...allowed].join("|")})/` },
}));

const registered = Object.keys(MODULE_DEPENDENCIES).join("|");

module.exports = {
  forbidden: [
    { name: "no-circular", severity: "error", from: {}, to: { circular: true } },
    {
      name: "not-to-unresolvable",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: "app-only-module-public",
      comment: "app은 modules/*/index.ts 또는 server.ts만 가져온다.",
      severity: "error",
      from: { path: "^src/(app/|proxy\\.ts$)" },
      to: {
        path: "^src/modules/",
        pathNot: "^src/modules/[^/]+/(index|server)\\.ts$",
      },
    },
    {
      name: "no-cross-module-internal",
      comment: "다른 모듈은 index.ts·server.ts로만 사용한다.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/" },
      to: {
        path: "^src/modules/",
        pathNot: ["^src/modules/$1/", "^src/modules/[^/]+/(index|server)\\.ts$"],
      },
    },
    ...moduleDirection,
    {
      name: "module-registered",
      comment: "새 모듈은 MODULE_DEPENDENCIES에 등록해야 한다.",
      severity: "error",
      from: { path: "^src/modules/", pathNot: `^src/modules/(${registered})/` },
      to: {},
    },
    {
      name: "domain-is-pure",
      comment: "domain은 같은 모듈의 domain과 shared/domain만 가져온다.",
      severity: "error",
      from: { path: "^src/modules/([^/]+)/domain/" },
      to: { path: "^src/", pathNot: ["^src/modules/$1/domain/", "^src/shared/domain/"] },
    },
    {
      name: "domain-is-pure",
      comment: "shared/domain은 shared/domain만 가져온다.",
      severity: "error",
      from: { path: "^src/shared/domain/" },
      to: { path: "^src/", pathNot: "^src/shared/domain/" },
    },
    {
      name: "domain-is-pure",
      comment: "domain은 프레임워크·DB 라이브러리를 모른다.",
      severity: "error",
      from: { path: "^src/(modules/[^/]+|shared)/domain/" },
      to: { path: "node_modules/(react|react-dom|next|server-only|@supabase/[^/]+)/" },
    },
    {
      name: "client-not-reach-server",
      comment: "ui·index.ts(클라이언트 안전)에서 서버 코드에 닿으면 안 된다(간접 경로 포함).",
      severity: "error",
      from: { path: "^src/(modules/[^/]+/(ui/|index\\.ts$)|shared/(ui|domain)/)" },
      to: {
        path: "^src/(modules/[^/]+/(server\\.ts$|server/)|shared/server/)",
        reachable: true,
      },
    },
    {
      name: "shared-not-to-modules",
      severity: "error",
      from: { path: "^src/shared/" },
      to: { path: "^src/(modules|app)/" },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
      extensions: [".ts", ".tsx", ".d.ts", ".js", ".mjs", ".cjs", ".json", ".css"],
    },
  },
};
