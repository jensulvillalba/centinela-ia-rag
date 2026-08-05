import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";
import path from "node:path";

/**
 * Detecta la ruta del ejecutable de la CLI de Claude Code:
 * 1) busca "claude.cmd" en el PATH
 * 2) si no existe, busca "claude.exe" en el PATH
 * 3) si ninguno existe, usa "Get-Command claude" (PowerShell) como respaldo
 */
function detectarRutaClaude() {
  const directoriosPath = (process.env.PATH || process.env.Path || "")
    .split(path.delimiter)
    .filter(Boolean);

  for (const candidato of ["claude.cmd", "claude.exe"]) {
    for (const dir of directoriosPath) {
      const rutaCompleta = path.join(dir, candidato);
      if (existsSync(rutaCompleta)) {
        return rutaCompleta;
      }
    }
  }

  const respaldo = spawnSync(
    "powershell.exe",
    [
      "-NoProfile",
      "-Command",
      "(Get-Command claude -ErrorAction SilentlyContinue).Source",
    ],
    { encoding: "utf8" }
  );
  const rutaRespaldo = respaldo.stdout ? respaldo.stdout.trim() : "";
  if (rutaRespaldo) {
    return rutaRespaldo;
  }

  throw new Error(
    'No se encontró el ejecutable de "claude" (se intentó claude.cmd, claude.exe y Get-Command claude).'
  );
}

// Ruta detectada una sola vez y guardada en una constante.
export const CLAUDE_CLI_PATH = detectarRutaClaude();

// En Windows, ".cmd"/".bat" son scripts que requieren un intérprete: Node no
// puede lanzarlos directamente sin "shell: true" (falla con EINVAL). Para
// evitar "shell: true" seguimos ejecutándolo sin shell, invocando nosotros
// mismos cmd.exe (un binario real) como comando explícito. Esto es seguro
// porque el prompt del cliente NUNCA viaja como argumento: se envía por
// stdin, así que no hay texto de usuario que cmd.exe pueda reinterpretar.
const ES_SCRIPT_WINDOWS = /\.(cmd|bat)$/i.test(CLAUDE_CLI_PATH);

/**
 * Invoca "claude -p" como subproceso (sin shell: true) y devuelve el texto
 * de la respuesta. El prompt se envía por stdin (nunca como argumento) y se
 * ejecuta sin acceso a herramientas para que el modelo solo razone sobre el
 * contexto que se le entrega.
 */
export function preguntarAClaude(prompt, { systemPrompt, timeoutMs = 60000 } = {}) {
  const argsClaude = ["-p", "--tools", "", "--no-session-persistence"];
  if (systemPrompt) {
    argsClaude.push("--system-prompt", systemPrompt);
  }

  const comando = ES_SCRIPT_WINDOWS ? (process.env.ComSpec || "cmd.exe") : CLAUDE_CLI_PATH;
  const argumentos = ES_SCRIPT_WINDOWS ? ["/d", "/s", "/c", CLAUDE_CLI_PATH, ...argsClaude] : argsClaude;

  const resultado = spawnSync(comando, argumentos, {
    encoding: "utf8",
    input: prompt,
    timeout: timeoutMs,
    maxBuffer: 10 * 1024 * 1024,
  });

  if (resultado.error) {
    throw resultado.error;
  }
  if (resultado.status !== 0) {
    throw new Error(
      `"claude -p" terminó con código ${resultado.status}: ${resultado.stderr || "(sin stderr)"}`
    );
  }

  return resultado.stdout.trim();
}
