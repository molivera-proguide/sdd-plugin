#!/usr/bin/env node
/**
 * Regresión del auditor determinista.
 *
 * Construye un fixture SDD completo, le aplica una mutación por caso, corre
 * `sdd-audit.mjs` y verifica que detecte exactamente lo que debe — y que NO
 * reporte lo que no debe. Los casos `noFail` son los que importan más: cubren
 * los cambios de contrato de la v1.1 que podrían romper features ya cerradas.
 *
 * Uso:  node scripts/sdd-audit.test.mjs
 * Exit 0 si pasan todos, 1 si falla alguno.
 */

import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const AUDIT = join(dirname(fileURLToPath(import.meta.url)), "sdd-audit.mjs");

const REGISTRY = (status, closed) => `features:
  - id: 001-contacto
    type: feature
    status: ${status}
    domain: web
    owner: mario
    sprint: null
    created: 2026-08-01
    closed: ${closed}
    touches:
      - src/contacto/form.tsx
      - src/contacto/api.ts
    decisions: []
`;

const SPEC = `# Spec — 001-contacto

## US-1 · Enviar el formulario
- Given un visitante en la página
- When completa nombre, email y mensaje y envía
- Then el equipo recibe un email con esos datos

## Fuera de scope (v1)
- Guardar los envíos en base de datos — no hay persistencia en v1
`;

const PLAN = `# Plan — 001-contacto

## Comandos del proyecto
- scaffold: \`npm create vite@latest . -- --template react-ts\`
- install: \`npm install\`
- test: \`npm test\`
- lint: \`npm run lint\`
- build: \`npm run build\`
`;

const TASKS = `# Tasks — 001-contacto

- [x] T001 · US: — · Validar o crear el entorno mínimo
  - touches: \`src/contacto/form.tsx\`
- [x] T002 · US-1 · Entregar el envío del formulario de punta a punta
  - touches: \`src/contacto/api.ts\`
`;

const VALIDATE = `## Validate — 2026-08-02T10:00:00Z
- command_origin: sdd-validate
- gaps_encontrados: 0
- cobertura_inicial: 100
- iteration_number: 1

### Gaps accionables
- ninguno
`;

const IMPLEMENT = `
## Implement — 2026-08-02T12:00:00Z
- command_origin: sdd-implement
- tasks_completadas: 2/2
- tests: PASS
- lint: PASS
- build: N/A
- gate_override: false
`;

const REVIEW = `
## Review — 2026-08-02T13:00:00Z
- command_origin: sdd-review
- resultado: APROBADO
- criterios_sin_test: 0
- criterios_sin_implementar: 0
- gaps_ui: 0
- hallazgos_e2e: 0
- checklist_pendientes: N/A
- structural_issues: 0

### Hallazgos accionables
- ninguno
`;

const TASK_OVERRIDE = `
## Task Override — 2026-08-02T10:30:00Z
- command_origin: sdd-task
- authorized: true
- task: T002
- tasks_pendientes_anteriores: T001
`;

const TASK_OUT_OF_ORDER = `
## Task — 2026-08-02T11:00:00Z
- command_origin: sdd-task
- task: T002
- us_ref: US-1
- tests: PASS
- archivos_tocados: src/contacto/api.ts
- fuera_de_orden: true
`;

function build(root, o = {}) {
  const status = o.status ?? "CLOSED";
  const closed = o.closed ?? "2026-08-02";
  const dir = join(root, "specs", "001-contacto");
  mkdirSync(dir, { recursive: true });
  mkdirSync(join(root, "specs", "_registry"), { recursive: true });
  mkdirSync(join(root, "metrics"), { recursive: true });
  mkdirSync(join(root, "src", "contacto"), { recursive: true });

  writeFileSync(join(root, "specs/_registry/features.yaml"), o.registry ?? REGISTRY(status, closed));
  writeFileSync(join(dir, "feature.status.md"), `status: ${status}\nfeature_id: 001-contacto\ncreated: 2026-08-01\nlast_command: sdd-generate\n`);
  writeFileSync(join(dir, "input.md"), "# Brief\nFormulario de contacto.\n");
  writeFileSync(join(dir, "constitution.md"), "# Constitution\n- MUST: tests antes del código\n");
  writeFileSync(join(dir, "spec.md"), o.spec ?? SPEC);
  writeFileSync(join(dir, "plan.md"), o.plan ?? PLAN);
  writeFileSync(join(dir, "tasks.md"), o.tasks ?? TASKS);
  writeFileSync(join(root, "metrics/001-contacto-metrics.md"), o.metrics ?? VALIDATE + IMPLEMENT + REVIEW);
  writeFileSync(join(root, "src/contacto/form.tsx"), "// stub\n");
  writeFileSync(join(root, "src/contacto/api.ts"), "// stub\n");
}

function audit(root) {
  try {
    return { code: 0, out: execFileSync("node", [AUDIT, root], { encoding: "utf8" }) };
  } catch (e) {
    return { code: e.status ?? 1, out: (e.stdout ?? "") + (e.stderr ?? "") };
  }
}

/** name, opciones del fixture, y qué se espera del reporte. */
const CASES = [
  ["fixture limpio", {}, { noFail: true }],
  [
    "gaps_encontrados no coincide con sus líneas VNNN",
    { metrics: VALIDATE.replace("gaps_encontrados: 0", "gaps_encontrados: 2").replace("- ninguno", "- V001 | parcial | spec.md | falta criterio") + IMPLEMENT + REVIEW },
    { needle: "gaps_encontrados 2 pero 1" },
  ],
  [
    "gate_override true sin bloque Gate Override",
    { metrics: VALIDATE + IMPLEMENT.replace("gate_override: false", "gate_override: true") + REVIEW },
    { needle: "sin ## Gate Override vigente" },
  ],
  ["CLOSED sin Review APROBADO", { metrics: VALIDATE + IMPLEMENT }, { needle: "CLOSED sin un último ## Review APROBADO" }],
  ["Review APROBADO con la entrada OPEN", { status: "OPEN", closed: "null" }, { needle: "no está CLOSED" }],
  [
    "task fuera de orden sin Task Override",
    { metrics: VALIDATE + TASK_OUT_OF_ORDER + IMPLEMENT + REVIEW },
    { needle: "sin ## Task Override anterior" },
  ],
  [
    "bloque Task que referencia un TNNN inexistente",
    { metrics: VALIDATE + TASK_OUT_OF_ORDER.replace("task: T002", "task: T099") + IMPLEMENT + REVIEW },
    { needle: "T099, que no existe" },
  ],
  ["touches con glob", { registry: REGISTRY("CLOSED", "2026-08-02").replace("- src/contacto/form.tsx", "- src/contacto/**") }, { needle: "touches con glob" }],
  ["type inválido en el registro", { registry: REGISTRY("CLOSED", "2026-08-02").replace("type: feature", "type: epic") }, { needle: "type inválido" }],
  [
    "Review APROBADO con checklist_pendientes 2",
    { metrics: VALIDATE + IMPLEMENT + REVIEW.replace("checklist_pendientes: N/A", "checklist_pendientes: 2") },
    { needle: "checklist_pendientes: 2" },
  ],
  ["tasks_completadas no coincide con tasks.md", { tasks: TASKS + "- [x] T003 · US-1 · Otra cosa\n  - touches: `src/contacto/api.ts`\n" }, { needle: "tasks_completadas 2/2 contra 3" }],
  ["task sin referencia US", { tasks: TASKS.replace("- [x] T002 · US-1 · Entregar", "- [x] T002 · Entregar") }, { needle: "sin referencia US-N" }],
  ["spec.md sin Fuera de scope", { spec: "# Spec\n\n## US-1\n- Given algo\n" }, { needle: 'sin sección "## Fuera de scope' }],
  ["plan.md sin comando de test", { plan: PLAN.replace("- test: `npm test`\n", "") }, { needle: 'sin comando "test"' }],
  [
    "Implement con command_origin inválido",
    { metrics: VALIDATE + IMPLEMENT.replace("command_origin: sdd-implement", "command_origin: manual") + REVIEW },
    { needle: "command_origin" },
  ],

  // --- No deben producir FAIL: cambios de contrato de la v1.1 ---
  ["tasks [x] sin bloques Task", {}, { noFail: true }],
  ["Review APROBADO con checklist_pendientes N/A", {}, { noFail: true, absent: "checklist_pendientes" }],
  ["Task Override presente antes del Task adelantado", { metrics: VALIDATE + TASK_OVERRIDE + TASK_OUT_OF_ORDER + IMPLEMENT + REVIEW }, { noFail: true }],
  [
    "Implement con command_origin sdd-task",
    { metrics: VALIDATE + IMPLEMENT.replace("command_origin: sdd-implement", "command_origin: sdd-task") + REVIEW },
    { noFail: true },
  ],
  [
    "entrada type fix sin carpeta en specs/",
    {
      registry:
        REGISTRY("CLOSED", "2026-08-02") +
        `  - id: fix-001-timezone
    type: fix
    status: CLOSED
    domain: web
    owner: ana
    sprint: null
    created: 2026-08-03
    closed: 2026-08-03
    touches:
      - src/util/tz.ts
    decisions: []
`,
    },
    { noFail: true },
  ],
  [
    "bloque E2E externo no rompe el parseo de gates",
    { metrics: VALIDATE + IMPLEMENT + "\n## E2E — 2026-08-02T12:30:00Z\n- command_origin: sdd-e2e\n- casos_totales: 3\n- passed: 3\n- failed: 0\n" + REVIEW },
    { noFail: true },
  ],
];

let ok = 0;
let bad = 0;
for (const [name, opts, expect] of CASES) {
  const root = mkdtempSync(join(tmpdir(), "sdd-fx-"));
  try {
    build(root, opts);
    const { code, out } = audit(root);
    const problems = [];
    if (expect.noFail) {
      if (code !== 0) problems.push(`esperaba exit 0, dio ${code}`);
      if (/✖ FAIL/.test(out)) problems.push("reportó un FAIL y no debía");
      if (expect.absent && out.includes(expect.absent)) problems.push(`mencionó "${expect.absent}" y no debía`);
    } else {
      if (code !== 1) problems.push(`esperaba exit 1, dio ${code}`);
      if (expect.needle && !out.includes(expect.needle)) problems.push(`no encontró "${expect.needle}"`);
    }
    if (problems.length) {
      bad++;
      console.log(`  FALLO  ${name}`);
      for (const p of problems) console.log(`         ${p}`);
      console.log(out.split("\n").filter((l) => l.includes("[")).map((l) => "         " + l.trim()).join("\n"));
    } else {
      ok++;
      console.log(`  ok     ${name}`);
    }
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}

console.log(`\n${ok}/${ok + bad} casos correctos`);
process.exit(bad ? 1 : 0);
