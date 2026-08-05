import { appendFileSync, mkdirSync } from "node:fs";
import path from "node:path";
import { RAIZ_PROYECTO } from "./catalogo.js";

const DIR_LOGS = path.join(RAIZ_PROYECTO, "logs");
const ARCHIVO_LOG = path.join(DIR_LOGS, "conversaciones.jsonl");

/**
 * Agrega una línea JSON al log de trazabilidad de conversaciones.
 * Formato: {timestamp, pregunta, respuesta, tipo, escalada}
 */
export function registrarInteraccion({ pregunta, respuesta, tipo, escalada }) {
  mkdirSync(DIR_LOGS, { recursive: true });

  const entrada = {
    timestamp: new Date().toISOString(),
    pregunta,
    respuesta,
    tipo,
    escalada,
  };

  appendFileSync(ARCHIVO_LOG, JSON.stringify(entrada) + "\n", "utf8");
  return entrada;
}
