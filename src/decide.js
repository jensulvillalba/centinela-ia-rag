import { readFileSync } from "node:fs";
import path from "node:path";
import {
  RAIZ_PROYECTO,
  cargarCatalogo,
  normalizar,
  formatoCOP,
  detectarCategoria,
  detectarProducto,
} from "./catalogo.js";
import { clasificarPregunta } from "./clasificar.js";
import { filtrarProductos } from "./exacta.js";
import { preguntarAClaude } from "./claude.js";
import { registrarInteraccion } from "./logger.js";

export const MENSAJE_ESCALAMIENTO =
  "No tengo esa información disponible en este momento. Un asesor humano se pondrá en contacto contigo para ayudarte.";

const SENALES_PRECIO = [/\bprecio\b/, /\bcosto\b/, /cuanto (cuesta|cuestan|vale|valen)/, /\bvalor\b/];
const SENALES_STOCK = [/\bstock\b/, /\bdisponible\b/, /\bdisponibilidad\b/, /\bunidades\b/];
const SENALES_LISTADO = [/que tienen en/, /catalogo de/, /muestrame/, /lista(me)? de/, /que productos/, /catalogo completo/];

const MENSAJE_SALUDO =
  "¡Hola! Bienvenido a Mobiliaria Andina. Puedo ayudarte con información sobre productos, precios, disponibilidad o políticas de la tienda. ¿Sobre qué te gustaría consultar?";

const UNIDAD_SALUDO =
  "(?:hola+|ola+|hey+|ey+|buenos dias|buenas tardes|buenas noches|buen dia|muy buenas|buenas|que tal|q tal|como estas|como esta|como van|saludos|que hay|quiubo)";
const PATRON_SALUDO_COMPLETO = new RegExp(`^${UNIDAD_SALUDO}(?:\\s+${UNIDAD_SALUDO})*$`);

/**
 * Detecta un saludo genérico sin pregunta real (hola, buenas, buenos días,
 * combinaciones de esos, etc.). Se compara contra el mensaje COMPLETO tras
 * quitar tildes/mayúsculas/puntuación, así que cualquier contenido extra
 * (un producto, un "quiero saber...") hace que no matchee y el mensaje
 * siga el flujo normal de clasificación.
 */
function esSaludoGenerico(pregunta) {
  const q = normalizar(pregunta)
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!q) return false;
  return PATRON_SALUDO_COMPLETO.test(q);
}

/**
 * Resuelve una pregunta clasificada como "exacta": identifica producto,
 * categoría e intención, y usa filtrarProductos() (src/exacta.js) para
 * obtener los datos, con código 100% determinístico. Devuelve null si no
 * hay suficiente información para responder sin inventar.
 */
function resolverExacta(pregunta) {
  const catalogo = cargarCatalogo();
  const q = normalizar(pregunta);

  const esSuperlativoBarato = /mas barat|mas econom/.test(q);
  const esSuperlativoCaro = /mas car[oa]|mas costos/.test(q);
  const esPrecio = SENALES_PRECIO.some((r) => r.test(q));
  const esStock = SENALES_STOCK.some((r) => r.test(q));
  const esListado = SENALES_LISTADO.some((r) => r.test(q));

  const categoria = detectarCategoria(q);
  const producto = detectarProducto(q, catalogo);

  // Precio o stock de un producto puntual identificado en la pregunta.
  if (producto && (esPrecio || esStock)) {
    if (esPrecio) {
      return `${producto.nombre} tiene un precio de $${formatoCOP(producto.precio)} COP.`;
    }
    return `${producto.nombre} tiene ${producto.stock} unidades disponibles en stock.`;
  }

  // Superlativo: más barato/caro, opcionalmente dentro de una categoría.
  if (esSuperlativoBarato || esSuperlativoCaro) {
    const universo = filtrarProductos({ categoria: categoria ?? undefined }, catalogo);
    if (universo.length === 0) return null;
    const ordenado = [...universo].sort((a, b) =>
      esSuperlativoBarato ? a.precio - b.precio : b.precio - a.precio
    );
    const top = ordenado[0];
    const calificativo = esSuperlativoBarato ? "la opción más económica" : "la opción más costosa";
    const ambito = categoria ? ` en ${categoria}` : " de todo el catálogo";
    return `${top.nombre} es ${calificativo}${ambito}, con un precio de $${formatoCOP(top.precio)} COP.`;
  }

  // Listado por categoría (opcionalmente solo disponibles) o catálogo completo.
  if (esListado || (categoria && !producto)) {
    const universo = filtrarProductos(
      { categoria: categoria ?? undefined, disponible: esStock ? true : undefined },
      catalogo
    );
    if (universo.length === 0) return null;
    const items = universo.map((p) => `${p.nombre} ($${formatoCOP(p.precio)} COP)`).join("; ");
    const ambito = categoria ?? "nuestro catálogo";
    return `En ${ambito} tenemos: ${items}.`;
  }

  // Había señal de precio/stock pero no se identificó producto ni categoría.
  return null;
}

const TOKEN_SIN_INFO = "NO_TENGO_ESA_INFORMACION";

const SYSTEM_PROMPT = `Eres el asistente virtual de atención al cliente de Mobiliaria Andina, una tienda colombiana de mobiliario de oficina.

Primero decide, en silencio, si la pregunta del cliente se puede responder por completo usando SOLO datos que aparecen LITERALMENTE en el contexto (catálogo, políticas o preguntas frecuentes).

CASO A — La respuesta SÍ está completa y literalmente en el contexto:
Respóndela en un único párrafo de 2 a 4 frases, en español, en texto plano, sin markdown, sin listas ni saltos de línea ni emojis. Primero entrega el dato completo que pidió el cliente; si quieres, puedes cerrar con una pregunta breve de seguimiento para ayudarlo mejor (por ejemplo, para afinar una recomendación), pero solo después de haber dado ya la información solicitada, nunca en lugar de darla.

CASO B — El contexto no tiene el dato COMPLETO y EXACTO que el cliente necesita para quedar resuelto (por ejemplo: falta el costo, la cobertura por ciudad, un plazo específico, o solo hay información parcial/genérica, o el contexto mismo dice "pregúntale al asesor"):
Tu salida completa, de la primera letra a la última, DEBE SER exactamente este token, sin nada antes ni después, sin puntuación, sin comillas, sin ninguna otra palabra:
${TOKEN_SIN_INFO}

Prohibido en CASO B (si tu respuesta contiene cualquiera de estas construcciones, es un ERROR):
- Cualquier palabra, frase o explicación además del token. El token es la respuesta completa, no una parte de ella.
- Cualquier pregunta al cliente.
- Cualquier oferta de escalar hecha por ti mismo ("voy a escalar", "te voy a contactar con un asesor"): el sistema ya se encarga de escalar cuando ve el token, no lo anuncies con tus palabras.

Ejemplo concreto:
Pregunta: "¿Instalan a domicilio los escritorios?"
Contexto relevante: "Si necesitas el servicio de armado a domicilio, pregúntale al asesor por disponibilidad y costo en tu ciudad."
Tu única respuesta válida: ${TOKEN_SIN_INFO}

Reglas adicionales:
- Nunca combines una respuesta parcial con el token: es uno u otro, nunca ambos.
- Nunca inventes ni deduzcas precios, políticas, plazos, garantías, cobertura geográfica, servicios o cualquier otro dato que no esté escrito tal cual en el contexto.
- Ante la duda, usa siempre el CASO B.`;

function construirContexto() {
  const catalogo = readFileSync(path.join(RAIZ_PROYECTO, "data", "catalogo.json"), "utf8");
  const politicas = readFileSync(path.join(RAIZ_PROYECTO, "data", "politicas.md"), "utf8");
  const faq = readFileSync(path.join(RAIZ_PROYECTO, "data", "faq.md"), "utf8");

  return `CONTEXTO - CATÁLOGO (JSON):\n${catalogo}\n\nCONTEXTO - POLÍTICAS:\n${politicas}\n\nCONTEXTO - PREGUNTAS FRECUENTES:\n${faq}`;
}

/**
 * Resuelve una pregunta clasificada como "razonamiento": le pasa al modelo
 * (vía claude.js) el catálogo, las políticas y el FAQ como contexto.
 */
function resolverPorRazonamiento(pregunta) {
  const prompt = `${construirContexto()}\n\nPREGUNTA DEL CLIENTE:\n${pregunta}`;
  return preguntarAClaude(prompt, { systemPrompt: SYSTEM_PROMPT });
}

function esRespuestaDeEscalamiento(respuesta) {
  const r = normalizar(respuesta);
  return r.includes("no tengo esa informacion") && r.includes("asesor humano");
}

// Salvaguarda determinística: la regla de negocio (escalar siempre igual
// cuando falta el dato) no puede depender solo del prompt. En vez de mirar
// si la respuesta contiene un "?" (lo cual disparaba falsos positivos: el
// modelo podía dar el dato completo y cerrar con una pregunta de
// seguimiento legítima), buscamos el token exacto que el prompt le pide
// usar SOLO cuando no tiene el dato. Ese token no aparece en ninguna
// fuente de datos ni tiene motivo para aparecer salvo que el modelo esté
// siguiendo la instrucción de CASO B, así que es una señal confiable.
// También cubrimos, como red de seguridad adicional, el caso en que el
// modelo ignore el token y anuncie el escalamiento con sus propias
// palabras en vez de usarlo.
function debeForzarseEscalamiento(respuesta) {
  const r = normalizar(respuesta);
  const usaToken = respuesta.includes(TOKEN_SIN_INFO);
  const anunciaEscalamientoPropio = /escalar/.test(r);
  const remiteAAsesorConSusPalabras = r.includes("asesor") && /recomiendo|recomendamos/.test(r);
  return usaToken || anunciaEscalamientoPropio || remiteAAsesorConSusPalabras;
}

/**
 * Punto de entrada único: clasifica la pregunta (clasificar.js), la
 * resuelve por la vía que corresponda (exacta.js o claude.js) y deja
 * traza en logs/conversaciones.jsonl. Nunca inventa: si ninguna fuente
 * tiene la respuesta, escala a un humano.
 */
export function decidir(pregunta) {
  let respuesta;
  let tipo;
  let escalada;

  if (esSaludoGenerico(pregunta)) {
    respuesta = MENSAJE_SALUDO;
    tipo = "saludo";
    escalada = false;
  } else if (clasificarPregunta(pregunta) === "exacta") {
    const resultado = resolverExacta(pregunta);

    if (resultado === null) {
      respuesta = MENSAJE_ESCALAMIENTO;
      tipo = "escalamiento";
      escalada = true;
    } else {
      respuesta = resultado;
      tipo = "exacta";
      escalada = false;
    }
  } else {
    respuesta = resolverPorRazonamiento(pregunta);

    if (debeForzarseEscalamiento(respuesta)) {
      respuesta = MENSAJE_ESCALAMIENTO;
    }

    escalada = esRespuestaDeEscalamiento(respuesta);
    tipo = escalada ? "escalamiento" : "razonamiento";
  }

  return registrarInteraccion({ pregunta, respuesta, tipo, escalada });
}
