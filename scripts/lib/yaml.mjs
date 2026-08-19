/**
 * Parser YAML mínimo, sin dependencias.
 *
 * Cubre exactamente el subconjunto que usan los archivos del modelo SDD:
 * mapas anidados, secuencias de escalares, secuencias de mapas, flow inline
 * (`[]`, `[a, b]`, `{}`), comentarios y comillas.
 *
 * No cubre —y no hace falta— anchors, aliases, multi-documento, bloques
 * literales (`|`, `>`), claves complejas ni tipos explícitos.
 *
 * Existe porque un directorio de plugin no se instala con npm: el paquete
 * `yaml` no está disponible en runtime. El registro, los sprints y el grafo
 * tienen forma fija y conocida, así que este subconjunto alcanza.
 */

export function scalar(s) {
  if (s === "" || s === "null" || s === "~") return null;
  if (s === "true") return true;
  if (s === "false") return false;
  if (/^".*"$/.test(s) || /^'.*'$/.test(s)) return s.slice(1, -1);
  if (/^\[\s*\]$/.test(s)) return [];
  if (/^\{\s*\}$/.test(s)) return {};
  if (/^\[.*\]$/.test(s)) {
    return s
      .slice(1, -1)
      .split(",")
      .map((x) => scalar(x.trim()))
      .filter((x) => x !== null);
  }
  if (/^-?\d+(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export function parseYaml(text) {
  const lines = [];
  for (const raw of String(text).split(/\r?\n/)) {
    const line = raw.replace(/\t/g, "  ");
    if (line.trim() === "" || /^\s*#/.test(line)) continue;
    lines.push({ indent: line.match(/^ */)[0].length, text: line.trim() });
  }
  let i = 0;
  const at = () => lines[i];

  function node(indent) {
    if (i >= lines.length || at().indent < indent) return null;
    return /^-( |$)/.test(at().text) ? seq(indent) : map(indent);
  }

  function seq(indent) {
    const out = [];
    while (i < lines.length && at().indent === indent && /^-( |$)/.test(at().text)) {
      const rest = at().text.replace(/^-\s*/, "");
      i++;
      if (rest === "") {
        out.push(i < lines.length && at().indent > indent ? node(at().indent) : null);
      } else if (/^[^:]+:(\s|$)/.test(rest)) {
        const m = rest.match(/^([^:]+):\s*(.*)$/);
        const item = {};
        const key = m[1].trim();
        const val = m[2].trim();
        if (val === "" && i < lines.length && at().indent > indent) {
          item[key] = node(at().indent);
        } else {
          item[key] = scalar(val);
        }
        while (i < lines.length && at().indent > indent && !/^-( |$)/.test(at().text)) {
          Object.assign(item, map(at().indent));
        }
        out.push(item);
      } else {
        out.push(scalar(rest));
      }
    }
    return out;
  }

  function map(indent) {
    const out = {};
    while (i < lines.length && at().indent === indent && !/^-( |$)/.test(at().text)) {
      const m = at().text.match(/^([^:]+):\s*(.*)$/);
      if (!m) {
        i++;
        continue;
      }
      const key = m[1].trim();
      const val = m[2].trim();
      i++;
      if (val === "" && i < lines.length && at().indent > indent) {
        out[key] = node(at().indent);
      } else {
        out[key] = scalar(val);
      }
    }
    return out;
  }

  return node(lines.length ? lines[0].indent : 0);
}

export default { parseYaml, scalar };
