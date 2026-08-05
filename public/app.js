const mensajesEl = document.getElementById("mensajes");
const formularioEl = document.getElementById("formulario");
const entradaEl = document.getElementById("entrada");
const enviarEl = document.querySelector(".chat__enviar");

function agregarBurbujaCliente(texto) {
  const burbuja = document.createElement("div");
  burbuja.className = "burbuja burbuja--cliente";
  burbuja.textContent = texto;
  mensajesEl.appendChild(burbuja);
  mensajesEl.scrollTop = mensajesEl.scrollHeight;
}

function agregarBurbujaAsistente(texto, escalada) {
  const burbuja = document.createElement("div");
  burbuja.className = escalada ? "burbuja burbuja--escalada" : "burbuja burbuja--asistente";

  if (escalada) {
    const etiqueta = document.createElement("span");
    etiqueta.className = "burbuja__etiqueta";
    etiqueta.textContent = "Derivado a un asesor humano";
    burbuja.appendChild(etiqueta);
    burbuja.appendChild(document.createElement("br"));
  }

  burbuja.appendChild(document.createTextNode(texto));
  mensajesEl.appendChild(burbuja);
  mensajesEl.scrollTop = mensajesEl.scrollHeight;
}

async function enviarPregunta(pregunta) {
  const respuesta = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ pregunta }),
  });

  if (!respuesta.ok) {
    throw new Error("Error del servidor");
  }

  return respuesta.json();
}

formularioEl.addEventListener("submit", async (evento) => {
  evento.preventDefault();
  const pregunta = entradaEl.value.trim();
  if (!pregunta) return;

  agregarBurbujaCliente(pregunta);
  entradaEl.value = "";
  entradaEl.disabled = true;
  enviarEl.disabled = true;

  try {
    const datos = await enviarPregunta(pregunta);
    agregarBurbujaAsistente(datos.respuesta, datos.escalada);
  } catch (error) {
    agregarBurbujaAsistente(
      "Ocurrió un problema al procesar tu pregunta. Intenta de nuevo en un momento.",
      false
    );
  } finally {
    entradaEl.disabled = false;
    enviarEl.disabled = false;
    entradaEl.focus();
  }
});
