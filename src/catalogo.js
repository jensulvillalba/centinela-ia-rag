import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ_PROYECTO = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  ".."
);

export function cargarCatalogo() {
  const ruta = path.join(RAIZ_PROYECTO, "data", "catalogo.json");
  return JSON.parse(readFileSync(ruta, "utf8"));
}

export function normalizar(texto) {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .trim();
}

export function formatoCOP(numero) {
  return numero.toLocaleString("es-CO");
}

// --- Detección de categoría y producto mencionados en una pregunta ---
const PALABRAS_POR_CATEGORIA = {
  Escritorios: ["escritorio"],
  Sillas: ["silla"],
  Almacenamiento: ["almacenamiento", "archivador", "estanteria", "locker", "biblioteca"],
  "Salas de Reunión": ["sala de reunion", "mesa de juntas", "reunion"],
  Divisiones: ["division", "divisorio"],
  Accesorios: ["accesorio", "perchero", "papelera"],
};

// Palabras genéricas de categoría/tipo que no sirven para identificar un producto puntual.
const PALABRAS_GENERICAS = new Set([
  "escritorio", "escritorios", "silla", "sillas", "mesa", "mesas", "panel",
  "modulo", "estanteria", "archivador", "locker", "biblioteca", "papelera",
  "perchero", "taburete", "de", "del", "la", "el", "los", "las", "para",
  "con", "en", "y", "puestos", "puesto",
]);

/**
 * Detecta la categoría del catálogo mencionada en una pregunta ya
 * normalizada (ver normalizar()). Devuelve null si no menciona ninguna.
 */
export function detectarCategoria(preguntaNormalizada) {
  for (const [categoria, palabras] of Object.entries(PALABRAS_POR_CATEGORIA)) {
    if (palabras.some((palabra) => preguntaNormalizada.includes(palabra))) {
      return categoria;
    }
  }
  return null;
}

/**
 * Detecta el producto del catálogo más probablemente mencionado en una
 * pregunta ya normalizada, por coincidencia de palabras distintivas del
 * nombre. Devuelve null si ninguno coincide.
 */
export function detectarProducto(preguntaNormalizada, catalogo) {
  let mejor = null;
  let mejorPuntaje = 0;

  for (const producto of catalogo) {
    const palabrasProducto = normalizar(producto.nombre)
      .split(/\s+/)
      .filter((palabra) => palabra.length > 2 && !PALABRAS_GENERICAS.has(palabra));

    const puntaje = palabrasProducto.filter((palabra) =>
      preguntaNormalizada.includes(palabra)
    ).length;

    if (puntaje > mejorPuntaje) {
      mejorPuntaje = puntaje;
      mejor = producto;
    }
  }

  return mejorPuntaje > 0 ? mejor : null;
}
