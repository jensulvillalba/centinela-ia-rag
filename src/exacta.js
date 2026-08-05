import { cargarCatalogo, normalizar } from "./catalogo.js";

/**
 * Filtra el catálogo con criterios estructurados, con código determinístico
 * (sin usar el modelo). Cualquier filtro omitido no restringe el resultado.
 *
 * @param {object} filtros
 * @param {string} [filtros.categoria] - Categoría exacta (no distingue mayúsculas/acentos).
 * @param {number} [filtros.precioMin] - Precio mínimo en COP (inclusive).
 * @param {number} [filtros.precioMax] - Precio máximo en COP (inclusive).
 * @param {boolean} [filtros.disponible] - true: solo con stock > 0, false: solo agotados.
 * @param {Array<object>} [catalogo] - Catálogo a filtrar (por defecto, se carga de data/catalogo.json).
 * @returns {Array<object>} Productos que cumplen todos los filtros indicados.
 */
export function filtrarProductos(
  { categoria, precioMin, precioMax, disponible } = {},
  catalogo = cargarCatalogo()
) {
  const categoriaNormalizada = categoria ? normalizar(categoria) : null;

  return catalogo.filter((producto) => {
    if (categoriaNormalizada && normalizar(producto.categoria) !== categoriaNormalizada) {
      return false;
    }
    if (precioMin != null && producto.precio < precioMin) {
      return false;
    }
    if (precioMax != null && producto.precio > precioMax) {
      return false;
    }
    if (disponible === true && producto.stock <= 0) {
      return false;
    }
    if (disponible === false && producto.stock > 0) {
      return false;
    }
    return true;
  });
}
