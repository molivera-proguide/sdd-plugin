#!/usr/bin/env node
/**
 * sdd-audit — Auditor determinista del modelo SDD.
 *
 * Lee los mismos archivos que los agentes (registro, specs, métricas, grafo, sprints)
 * y verifica consistencia. Sin IA, sin tokens, sin dependencias externas.
 *
 * Uso:  node <plugin>/scripts/sdd-audit.mjs [ruta-del-proyecto]
 *       Sin argumento, audita el directorio actual.
 *
 * Salida: reporte por consola.
 * Exit 0 = OK (puede haber WARN) · Exit 1 = al menos un FAIL.
 *
 * Lo que este script verifica, los agentes NO lo recalculan: leen su salida.
 */

import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseYaml } from "./lib/yaml.mjs";

const ROOT = process.argv[2] ? resolve(process.argv[2]) : process.cwd();

const failures = [];
const warnings = [];
const passes = [];
const fail = (check, msg) => failures.push({ check, msg });
const warn = (check, msg) => warnings.push({ check, msg });
const pass = (check, msg) => passes.push({ check, msg });

const read = (p) => readFileSync(join(ROOT, p), "utf8");
const exists = (p) => existsSync(join(ROOT, p));
const isDir = (p) => existsSync(join(ROOT, p)) && statSync(join(ROOT, p)).isDirectory();

function loadYaml(p) {
  try {
    return parseYaml(read(p));
  } catch (e) {
    fail("parse", `${p}: no se pudo interpretar — ${e.message}`);
    return null;
  }
}

// ---------- helpers ----------
function parseStatusMd(p) {
  const out = {};
  for (const line of read(p).split(/\r?\n/)) {
    const m = line.match(/^(\w[\w_]*):\s*(.+)$/);
    if (m) out[m[1]] = m[2].trim();
  }
  return out;
}

function norm(p) {
  return String(p).replace(/\\/g, "/").replace(/^\.\//, "").replace(/\/+$/, "");
}

function overlap(a, b) {
  const A = norm(a);
  const B = norm(b);
  return A === B || A.startsWith(B + "/") || B.startsWith(A + "/");
}

function collectStrings(node, acc = []) {
  if (typeof node === "string") acc.push(node);
  else if (Array.isArray(node)) node.forEach((n) => collectStrings(n, acc));
  else if (node && typeof node === "object") Object.values(node).forEach((n) => collectStrings(n, acc));
  return acc;
}

function headSha() {
  if (!exists(".git/HEAD")) return null;
  const head = read(".git/HEAD").trim();
  if (/^[0-9a-f]{40}$/i.test(head)) return head;
  const m = head.match(/^ref:\s*(.+)$/);
  if (!m) return null;
  const ref = m[1].trim();
  if (exists(`.git/${ref}`)) return read(`.git/${ref}`).trim();
  if (exists(".git/packed-refs")) {
    for (const line of read(".git/packed-refs").split(/\r?\n/)) {
      const p = line.match(/^([0-9a-f]{40})\s+(.+)$/i);
      if (p && p[2].trim() === ref) return p[1];
    }
  }
  return null;
}

/**
 * Bloques `## Titulo — timestamp` del cuaderno de métricas, en orden físico.
 * El tipo es el heading sin el timestamp: "Validate", "Gate Override", "Task",
 * "Task Override", "Implement", "Review", "Fix", "E2E".
 * Los headings de nivel 3 (`### Gaps accionables`, `### 📊 Reporte…`) no cuentan.
 */
function metricBlocks(text) {
  const out = [];
  const re = /^##[ \t]+(.+)$/gm;
  const heads = [];
  let m;
  while ((m = re.exec(text)) !== null) {
    const type = m[1].split(/\s+[—–-]\s+/)[0].trim();
    heads.push({ type, start: m.index, end: re.lastIndex });
  }
  for (let k = 0; k < heads.length; k++) {
    const body = text.slice(heads[k].end, k + 1 < heads.length ? heads[k + 1].start : text.length);
    out.push({ type: heads[k].type, body, index: k });
  }
  return out;
}

const field = (body, name) => {
  const m = body.match(new RegExp(`^\\s*-\\s*${name}:\\s*(.+)$`, "m"));
  return m ? m[1].trim() : null;
};
const last = (blocks, type) => [...blocks].reverse().find((b) => b.type === type) || null;

// ---------- reporte ----------
function report() {
  console.log(`\nSDD audit — ${ROOT}\n`);
  if (passes.length) {
    console.log(`✔ OK (${passes.length})`);
    for (const p of passes) console.log(`   [${p.check}] ${p.msg}`);
  }
  if (warnings.length) {
    console.log(`\n⚠ WARN (${warnings.length})`);
    for (const w of warnings) console.log(`   [${w.check}] ${w.msg}`);
  }
  if (failures.length) {
    console.log(`\n✖ FAIL (${failures.length})`);
    for (const f of failures) console.log(`   [${f.check}] ${f.msg}`);
  }
  console.log("");
  process.exit(failures.length ? 1 : 0);
}

// ---------- registro ----------
const REGISTRY = "specs/_registry/features.yaml";
if (!exists(REGISTRY)) {
  if (isDir("specs")) {
    const dirs = readdirSync(join(ROOT, "specs")).filter((d) => d !== "_registry" && isDir(`specs/${d}`));
    if (dirs.length) fail("registro", `falta ${REGISTRY} pero specs/ tiene ${dirs.length} carpeta(s): ${dirs.join(", ")}`);
    else pass("registro", "sin registro y sin features — nada que auditar");
  } else {
    pass("registro", "el modelo todavía no se usó en este repo — nada que auditar");
  }
  report();
}

const registry = loadYaml(REGISTRY) ?? {};
const features = Array.isArray(registry.features) ? registry.features : [];
const typeOf = (f) => f.type ?? "feature";
if (!features.length) pass("registro", "registro presente y vacío");

// ---------- CHECK 1: registro ↔ specs ----------
const seen = new Set();
for (const f of features) {
  if (!f || !f.id) {
    fail("registro", "hay una entrada sin `id`");
    continue;
  }
  seen.add(f.id);
  if (!["feature", "fix"].includes(typeOf(f))) fail("registro", `${f.id}: type inválido "${f.type}" (feature | fix)`);
  if (!f.owner) warn("registro", `${f.id}: sin owner — no se pueden evaluar colisiones entre owners`);

  const globs = (Array.isArray(f.touches) ? f.touches : []).filter((t) => /[*?]|\[.*\]/.test(String(t)));
  if (globs.length)
    fail("registro", `${f.id}: touches con glob (${globs.join(", ")}) — deben ser rutas exactas para poder intersectarlas`);
  if (f.status === "OPEN" && !(Array.isArray(f.touches) && f.touches.length))
    fail("registro", `${f.id}: OPEN sin touches declarados — no se pueden evaluar colisiones`);
  for (const d of Array.isArray(f.decisions) ? f.decisions : [])
    if (!/^D\d{3,}$/.test(String(d).trim()))
      warn("registro", `${f.id}: decision "${d}" no usa el formato DNNN que escribe /sdd:log`);

  if (typeOf(f) === "fix") continue;

  const dir = `specs/${f.id}`;
  if (!isDir(dir)) {
    fail("registro", `${f.id}: sin carpeta ${dir}/`);
    continue;
  }
  const statusPath = `${dir}/feature.status.md`;
  if (!exists(statusPath)) {
    fail("registro", `${f.id}: falta ${statusPath}`);
    continue;
  }
  const st = parseStatusMd(statusPath);
  if (st.status !== f.status) fail("registro", `${f.id}: status desalineado — registro ${f.status}, feature.status.md ${st.status}`);
  if (!exists(`${dir}/input.md`)) fail("registro", `${f.id}: sin snapshot ${dir}/input.md`);
}
if (isDir("specs")) {
  for (const d of readdirSync(join(ROOT, "specs"))) {
    if (d === "_registry" || !isDir(`specs/${d}`)) continue;
    if (!seen.has(d)) fail("registro", `specs/${d}/ no tiene entrada en el registro`);
  }
}
if (!failures.some((f) => f.check === "registro")) pass("registro", `${features.length} entrada(s) consistentes con specs/`);

// ---------- CHECK 2: colisiones ----------
const open = features.filter((f) => f && f.status === "OPEN");
for (let a = 0; a < open.length; a++) {
  for (let b = a + 1; b < open.length; b++) {
    const A = open[a];
    const B = open[b];
    if (!A.owner || !B.owner || A.owner === B.owner) continue;
    const ta = Array.isArray(A.touches) ? A.touches : [];
    const tb = Array.isArray(B.touches) ? B.touches : [];
    const hits = ta.filter((x) => tb.some((y) => overlap(x, y)));
    if (hits.length)
      fail(
        "colisiones",
        `${A.id} (${typeOf(A)}, owner ${A.owner}) y ${B.id} (${typeOf(B)}, owner ${B.owner}) tocan: ${hits.join(", ")}`
      );
  }
}
if (open.length > 1 && !failures.some((f) => f.check === "colisiones"))
  pass("colisiones", `${open.length} entradas OPEN sin archivos en común entre owners distintos`);

// ---------- CHECK 3: gates y evidencia ----------
for (const f of features) {
  if (!f || !f.id || typeOf(f) === "fix") continue;
  const tasksPath = `specs/${f.id}/tasks.md`;
  const metricsPath = `metrics/${f.id}-metrics.md`;

  let taskIds = [];
  let doneIds = [];
  if (exists(tasksPath)) {
    for (const line of read(tasksPath).split(/\r?\n/)) {
      const m = line.match(/^\s*-\s*\[([ xX])\]\s*(T\d+)/);
      if (!m) continue;
      taskIds.push(m[2]);
      if (m[1] !== " ") doneIds.push(m[2]);
    }
  }

  if (!exists(metricsPath)) {
    if (f.status === "CLOSED") fail("gates", `${f.id}: CLOSED sin cuaderno ${metricsPath}`);
    else warn("gates", `${f.id}: sin cuaderno de métricas — validate todavía no corrió`);
    continue;
  }

  const text = read(metricsPath);
  const blocks = metricBlocks(text);

  const v = last(blocks, "Validate");
  if (!v) {
    warn("gates", `${f.id}: sin bloque ## Validate`);
  } else {
    if (field(v.body, "command_origin") !== "sdd-validate")
      fail("gates", `${f.id}: último ## Validate con command_origin inválido`);
    const gaps = field(v.body, "gaps_encontrados");
    if (gaps === null || !/^\d+$/.test(gaps)) {
      fail("gates", `${f.id}: gaps_encontrados no es un entero ("${gaps}")`);
    } else {
      const n = Number(gaps);
      const vn = (v.body.match(/^\s*-\s*V\d+\s*\|/gm) || []).length;
      const none = /^\s*-\s*ninguno\s*$/m.test(v.body);
      if (n === 0 && !none && vn === 0) fail("gates", `${f.id}: Validate con 0 gaps sin "- ninguno"`);
      if (n !== vn && n !== 0) fail("gates", `${f.id}: gaps_encontrados ${n} pero ${vn} línea(s) VNNN`);
    }
  }

  const impl = last(blocks, "Implement");
  if (impl) {
    const origin = field(impl.body, "command_origin");
    if (!["sdd-implement", "sdd-task"].includes(origin))
      fail("gates", `${f.id}: ## Implement con command_origin "${origin}" (sdd-implement | sdd-task)`);
    const tc = field(impl.body, "tasks_completadas");
    const m = tc && tc.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (!m) fail("gates", `${f.id}: tasks_completadas mal formado ("${tc}")`);
    else if (Number(m[1]) !== Number(m[2]) || Number(m[2]) !== taskIds.length)
      fail("gates", `${f.id}: tasks_completadas ${tc} contra ${taskIds.length} task(s) canónicas`);
    if (field(impl.body, "tests") !== "PASS") fail("gates", `${f.id}: ## Implement sin tests: PASS`);
    for (const k of ["lint", "build"]) {
      const val = field(impl.body, k);
      if (val && !/^(PASS|N\/A)/.test(val)) fail("gates", `${f.id}: ## Implement con ${k}: ${val}`);
    }
    const ov = field(impl.body, "gate_override");
    if (!["true", "false"].includes(ov)) fail("gates", `${f.id}: gate_override debe ser true o false`);
    if (ov === "true") {
      const go = last(blocks, "Gate Override");
      if (!go || (v && go.index < v.index)) fail("gates", `${f.id}: gate_override true sin ## Gate Override vigente`);
      else if (field(go.body, "authorized") !== "true" || field(go.body, "gate") !== "Validate")
        fail("gates", `${f.id}: ## Gate Override mal formado`);
    }
  } else if (taskIds.length && doneIds.length === taskIds.length) {
    warn("gates", `${f.id}: todas las tasks completas y sin ## Implement — falta cerrar la implementación`);
  }

  const rev = last(blocks, "Review");
  if (rev) {
    const res = field(rev.body, "resultado");
    if (!["APROBADO", "PENDIENTE"].includes(res)) fail("gates", `${f.id}: resultado inválido ("${res}")`);
    if (!impl || rev.index < impl.index) fail("gates", `${f.id}: ## Review anterior al ## Implement vigente`);
    if (res === "APROBADO") {
      for (const k of ["criterios_sin_test", "criterios_sin_implementar", "gaps_ui", "hallazgos_e2e", "structural_issues"]) {
        const val = field(rev.body, k);
        if (val === null || !/^\d+$/.test(val) || Number(val) !== 0)
          fail("gates", `${f.id}: Review APROBADO con ${k}: ${val}`);
      }
      const chk = field(rev.body, "checklist_pendientes");
      if (chk !== null && chk !== "N/A" && !(/^\d+$/.test(chk) && Number(chk) === 0))
        fail("gates", `${f.id}: Review APROBADO con checklist_pendientes: ${chk}`);
      if (f.status !== "CLOSED") fail("gates", `${f.id}: Review APROBADO pero la entrada no está CLOSED`);
    }
  }
  if (f.status === "CLOSED") {
    if (!rev || field(rev.body, "resultado") !== "APROBADO")
      fail("gates", `${f.id}: CLOSED sin un último ## Review APROBADO`);
    if (!f.closed) fail("gates", `${f.id}: CLOSED sin fecha en el campo closed`);
  }

  // Tasks: los bloques acumulativos no pueden mentir sobre tasks.md
  const overrides = blocks.filter((b) => b.type === "Task Override");
  for (const t of blocks.filter((b) => b.type === "Task")) {
    const id = field(t.body, "task");
    if (id && !taskIds.includes(id)) fail("gates", `${f.id}: ## Task referencia ${id}, que no existe en tasks.md`);
    if (field(t.body, "fuera_de_orden") === "true") {
      const auth = overrides.find((o) => field(o.body, "task") === id && o.index < t.index);
      if (!auth) fail("gates", `${f.id}: ${id} declarada fuera_de_orden sin ## Task Override anterior`);
    }
  }
  for (const o of overrides) {
    const id = field(o.body, "task");
    if (id && !taskIds.includes(id))
      fail("gates", `${f.id}: ## Task Override referencia ${id}, que no existe en tasks.md`);
  }
}
if (!failures.some((f) => f.check === "gates")) pass("gates", "la evidencia de cada feature es coherente con sus artefactos");

// ---------- CHECK 4: schema de artefactos ----------
for (const f of features) {
  if (!f || !f.id || typeOf(f) === "fix" || !isDir(`specs/${f.id}`)) continue;
  const dir = `specs/${f.id}`;

  if (exists(`${dir}/spec.md`) && !/^##\s+Fuera de scope/m.test(read(`${dir}/spec.md`)))
    fail("schema", `${f.id}: spec.md sin sección "## Fuera de scope (v1)"`);

  if (exists(`${dir}/plan.md`)) {
    const plan = read(`${dir}/plan.md`);
    if (!/^##\s+Comandos del proyecto/m.test(plan)) {
      fail("schema", `${f.id}: plan.md sin "## Comandos del proyecto"`);
    } else {
      for (const k of ["scaffold", "install", "test", "lint", "build"])
        if (!new RegExp(`^\\s*-\\s*${k}:\\s*\\S`, "m").test(plan)) fail("schema", `${f.id}: plan.md sin comando "${k}"`);
    }
  }

  if (exists(`${dir}/tasks.md`)) {
    const lines = read(`${dir}/tasks.md`).split(/\r?\n/);
    let current = null;
    const withTouches = new Set();
    for (const line of lines) {
      const t = line.match(/^\s*-\s*\[[ xX]\]\s*(T\d+)(.*)$/);
      if (t) {
        current = t[1];
        if (!/US[-:]/.test(t[2])) fail("schema", `${f.id}: ${current} sin referencia US-N ni "US: —"`);
        continue;
      }
      if (current && /^\s+-\s*touches:/.test(line)) withTouches.add(current);
    }
    for (const line of lines) {
      const t = line.match(/^\s*-\s*\[[ xX]\]\s*(T\d+)/);
      if (t && !withTouches.has(t[1])) fail("schema", `${f.id}: ${t[1]} no declara touches`);
    }

    const declared = new Set((Array.isArray(f.touches) ? f.touches : []).map(norm));
    const inTasks = new Set();
    for (const line of lines) {
      const m = line.match(/^\s+-\s*touches:\s*(.+)$/);
      if (!m) continue;
      for (const r of m[1].split(",")) {
        const v = r.trim().replace(/^`|`$/g, "");
        if (v) inTasks.add(norm(v));
      }
    }
    if (inTasks.size) {
      const missing = [...inTasks].filter((x) => !declared.has(x));
      const extra = [...declared].filter((x) => !inTasks.has(x));
      if (missing.length) fail("schema", `${f.id}: touches en tasks.md ausentes del registro: ${missing.join(", ")}`);
      if (extra.length) fail("schema", `${f.id}: touches en el registro ausentes de tasks.md: ${extra.join(", ")}`);
    }
  }
}
if (!failures.some((f) => f.check === "schema")) pass("schema", "los artefactos cumplen el esquema mínimo");

// ---------- CHECK 5: sprints ----------
const SPRINTS = "specs/_registry/sprints";
if (isDir(SPRINTS)) {
  const today = new Date().toISOString().slice(0, 10);
  for (const f of open) {
    if (!f.sprint) continue;
    const file = readdirSync(join(ROOT, SPRINTS)).find((x) => x.startsWith(String(f.sprint)));
    if (!file) {
      warn("sprints", `${f.id}: sprint "${f.sprint}" sin archivo en ${SPRINTS}/`);
      continue;
    }
    const s = loadYaml(`${SPRINTS}/${file}`) ?? {};
    if (s.end && String(s.end) < today) warn("sprints", `${f.id}: OPEN y su sprint ${f.sprint} terminó el ${s.end}`);
  }
}

// ---------- CHECK 6: grafo ----------
const GRAPH = "graph/domain.yaml";
if (exists(GRAPH)) {
  const g = loadYaml(GRAPH) ?? {};
  const sha = headSha();
  if (sha && g.meta && g.meta.commit && !sha.startsWith(String(g.meta.commit)))
    warn("grafo", `meta.commit ${g.meta.commit} difiere del HEAD ${sha.slice(0, 7)} — puede haber drift`);
  const missing = collectStrings(g.domains).filter((p) => /[/.]/.test(p) && !exists(p));
  if (missing.length) warn("grafo", `rutas del grafo que ya no existen: ${missing.slice(0, 8).join(", ")}`);
  const covered = collectStrings(g.domains).map(norm);
  const uncovered = features
    .filter((f) => f && f.status === "OPEN" && Array.isArray(f.touches))
    .flatMap((f) => f.touches.map(norm))
    .filter((t) => !covered.some((c) => overlap(t, c)));
  if (uncovered.length) warn("grafo", `touches OPEN que ningún dominio cubre: ${[...new Set(uncovered)].slice(0, 8).join(", ")}`);
  if (!warnings.some((w) => w.check === "grafo")) pass("grafo", "el grafo cubre los touches abiertos y sus rutas existen");
}

// ---------- CHECK 7: existing-arch ----------
if (exists("existing-arch.md")) {
  const arch = read("existing-arch.md");
  const lines = arch.split(/\r?\n/).length;
  if (lines > 120) warn("brownfield", `existing-arch.md tiene ${lines} líneas (límite 120)`);
  const m = arch.match(/Generado contra commit:\s*([0-9a-f]+)/i) || arch.match(/Commit base:\s*([0-9a-f]+)/i);
  const sha = headSha();
  if (m && sha && !sha.startsWith(m[1])) warn("brownfield", `existing-arch.md generado contra ${m[1]}, HEAD es ${sha.slice(0, 7)}`);
}

// ---------- CHECK 8: tamaño de artefactos ----------
const LIMITS = { "constitution.md": 60, "spec.md": 80, "plan.md": 50 };
for (const f of features) {
  if (!f || !f.id || typeOf(f) === "fix") continue;
  for (const [name, limit] of Object.entries(LIMITS)) {
    const p = `specs/${f.id}/${name}`;
    if (!exists(p)) continue;
    const n = read(p).split(/\r?\n/).length;
    if (n > limit) warn("tamaño", `${f.id}/${name}: ${n} líneas (límite ${limit})`);
  }
  const t = `specs/${f.id}/tasks.md`;
  if (exists(t)) {
    const active = (read(t).match(/^\s*-\s*\[ \]\s*T\d+/gm) || []).length;
    if (active > 40) warn("tamaño", `${f.id}/tasks.md: ${active} tasks activas (límite 40)`);
  }
}

report();
