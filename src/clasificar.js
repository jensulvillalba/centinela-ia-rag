import { normalizar } from "./catalogo.js";

// Señales que activan la ruta "exacta". Mencionar solo una categoría
// (ej. "los escritorios") sin ninguna de estas señales no cuenta.
const SENALES_PRECIO = [/\bprecio\b/, /\bcosto\b/, /cuanto (cuesta|cuestan|vale|valen)/, /\bvalor\b/];
const SENALES_STOCK = [/\bstock\b/, /\bdisponible\b/, /\bdisponibilidad\b/, /\bunidades\b/];
const SENALES_SUPERLATIVO = [/mas barat/, /mas econom/, /mas car[oa]/, /mas costos/];

// Palabras de categoría del catálogo (ver PALABRAS_POR_CATEGORIA en
// catalogo.js) usadas solo para el patrón "verbo + categoría" de abajo.
const PALABRAS_CATEGORIA = [
  "escritorio",
  "silla",
  "almacenamiento",
  "archivador",
  "estanteria",
  "locker",
  "biblioteca",
  "sala de reunion",
  "mesa de juntas",
  "reunion",
  "division",
  "divisorio",
  "accesorio",
  "perchero",
  "papelera",
];

// "tienes/hay/venden [categoría]" (con hasta una palabra de relleno en
// medio, ej. "hay algún escritorio") cuenta como intención de listado.
// Deliberadamente exige que la categoría esté pegada al verbo para no
// matchear preguntas como "¿tiene garantía el escritorio ejecutivo?", que
// deben seguir yendo por razonamiento.
const PATRON_LISTADO_POR_CATEGORIA = new RegExp(
  `\\b(?:tienes|tiene|tienen|hay|venden|manejan)\\b(?:\\s+\\w+){0,1}\\s+(?:${PALABRAS_CATEGORIA.join("|")})`
);

const SENALES_LISTADO = [
  /que tienen en/,
  /catalogo de/,
  /muestrame/,
  /lista(me)? de/,
  /que productos/,
  /catalogo completo/,
  PATRON_LISTADO_POR_CATEGORIA,
];

const TODAS_LAS_SENALES = [
  ...SENALES_PRECIO,
  ...SENALES_STOCK,
  ...SENALES_SUPERLATIVO,
  ...SENALES_LISTADO,
];

/**
 * Clasifica una pregunta del cliente como "exacta" (resoluble con código
 * determinístico sobre el catálogo) o "razonamiento" (requiere pasarle
 * contexto al modelo). Solo es "exacta" si contiene alguna señal de precio,
 * stock, superlativo o intención de listado; mencionar una categoría sola
 * no basta.
 *
 * @param {string} pregunta
 * @returns {"exacta"|"razonamiento"}
 */
export function clasificarPregunta(pregunta) {
  const q = normalizar(pregunta);
  const esExacta = TODAS_LAS_SENALES.some((regex) => regex.test(q));
  return esExacta ? "exacta" : "razonamiento";
}
