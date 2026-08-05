import express from "express";
import path from "node:path";
import { RAIZ_PROYECTO } from "./src/catalogo.js";
import { decidir } from "./src/decide.js";

const app = express();
const PUERTO = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(RAIZ_PROYECTO, "public")));

app.post("/api/chat", (req, res) => {
  const pregunta = typeof req.body?.pregunta === "string" ? req.body.pregunta.trim() : "";

  if (!pregunta) {
    return res.status(400).json({ error: "Falta el campo 'pregunta'." });
  }

  try {
    const { respuesta, tipo, escalada } = decidir(pregunta);
    res.json({ respuesta, tipo, escalada });
  } catch (error) {
    console.error("Error al resolver la pregunta:", error);
    res.status(500).json({ error: "Error interno al procesar la pregunta." });
  }
});

app.listen(PUERTO, () => {
  console.log(`Centinela escuchando en http://localhost:${PUERTO}`);
});
