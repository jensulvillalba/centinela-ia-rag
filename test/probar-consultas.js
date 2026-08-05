import { decidir } from "../src/decide.js";

const preguntas = [
  // Exacta: precio directo de un producto
  "¿Cuánto cuesta el escritorio ejecutivo?",
  // Exacta: stock directo de un producto
  "¿Tienen stock de la silla gerencial confort plus?",
  // Exacta: superlativo dentro de una categoría
  "¿Cuál es la silla más barata?",
  // Exacta: listado por categoría
  "¿Qué tienen en sillas?",
  // Razonamiento: la respuesta SÍ está en el FAQ (garantía)
  "¿Cuánto dura la garantía de los productos?",
  // Razonamiento: la respuesta SÍ está en políticas (envíos)
  "¿Hacen envíos internacionales?",
  // Razonamiento: solo menciona categoría, sin señales de exacta -> no debe ir por filtro directo
  "¿Instalan a domicilio los escritorios?",
  // Exacta por señal de precio, pero el producto NO existe -> debe escalar sin inventar
  "¿Cuánto cuesta el sofá cama reclinable?",
  // Razonamiento: totalmente fuera de contexto -> debe escalar sin inventar
  "¿Venden pintura para paredes?",
  // Razonamiento: la respuesta SÍ está en políticas (horario)
  "¿Qué horario tienen los sábados?",
];

for (const pregunta of preguntas) {
  const resultado = decidir(pregunta);
  console.log("=".repeat(70));
  console.log("Pregunta :", resultado.pregunta);
  console.log("Tipo     :", resultado.tipo);
  console.log("Escalada :", resultado.escalada);
  console.log("Respuesta:", resultado.respuesta);
}

console.log("=".repeat(70));
console.log("Listo. Revisa logs/conversaciones.jsonl para ver la traza completa.");
