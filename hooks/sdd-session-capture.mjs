#!/usr/bin/env node
// Hook SessionStart. Anota la metadata de cada sesión en metrics/sessions.jsonl.
// Es el ancla sobre la que /sdd:metrics atribuye tokens a una feature: sin esto,
// DX_MET_006 es solo una estimación por peso de artefactos.
//
// Claude Code lo invoca con un JSON por stdin: session_id, transcript_path, cwd,
// y en SessionStart también `source` (startup | resume | clear | compact).
//
// Best effort: si algo falla, sale 0 y no bloquea el arranque de la sesión.
//
// Solo escribe en proyectos que usan SDD. Sin specs/ ni drafts/ no hace nada:
// el plugin puede estar instalado con --scope user y no tiene por qué ensuciar
// repos que no adoptaron el modelo.

import fs from "node:fs";
import path from "node:path";

async function readStdin() {
  const chunks = [];
  for await (const c of process.stdin) chunks.push(c);
  return Buffer.concat(chunks).toString("utf8");
}

try {
  const raw = await readStdin();
  const evt = raw ? JSON.parse(raw) : {};
  const projectDir = process.env.CLAUDE_PROJECT_DIR || evt.cwd || process.cwd();

  const usesSdd =
    fs.existsSync(path.join(projectDir, "specs")) ||
    fs.existsSync(path.join(projectDir, "drafts")) ||
    fs.existsSync(path.join(projectDir, "metrics"));

  if (usesSdd) {
    const metricsDir = path.join(projectDir, "metrics");
    fs.mkdirSync(metricsDir, { recursive: true });

    const entry = {
      session_id: evt.session_id ?? null,
      transcript_path: evt.transcript_path ?? null,
      cwd: evt.cwd ?? null,
      source: evt.source ?? null,
      captured_at: new Date().toISOString(),
    };

    fs.appendFileSync(path.join(metricsDir, "sessions.jsonl"), JSON.stringify(entry) + "\n");
  }
} catch {
  // nunca bloquear el arranque de la sesión por un fallo de captura
}
process.exit(0);
