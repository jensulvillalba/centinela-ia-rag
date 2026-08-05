# Centinela — Contexto del proyecto

## Reto
Centinela (Maratón de IA, Ruta N + Smart4AI). Asistente de atención al cliente con IA para una pyme ficticia. Entiende la consulta, responde con datos reales del negocio, recomienda según necesidad, y escala a un humano cuando no puede resolver. Cobertura 24/7 y trazabilidad de conversaciones.

## Reglas clave
- Participación individual; todo el trabajo dentro de este entorno.
- Nada de datos reales de ninguna empresa (todo inventado pero coherente).
- Nunca inventar una respuesta cuando no hay dato: decir que no se sabe y escalar a un humano.
- Trazabilidad: cada conversación se guarda con timestamp, pregunta, respuesta, tipo y si fue escalada.

## Arquitectura
- RAG local y liviano, SIN backend en la nube.
- SIN el SDK de Anthropic (@anthropic-ai/sdk) — no hay API key.
- Toda la parte de razonamiento se hace invocando el CLI "claude -p" como subproceso.
- Consultas exactas (precio, disponibilidad, categoría) se resuelven con código determinístico sobre los datos.
- Consultas de necesidad o abiertas se resuelven pasándole al modelo (vía "claude -p") el catálogo, políticas y FAQ como contexto, con instrucciones de responder en 2-4 frases, sin exceso de formato ni emojis.

## Negocio
- Nombre: Mobiliaria Andina — mobiliario de oficina (escritorios, sillas, estanterías, soluciones de espacios de trabajo).
- Tono de voz: profesional pero cercano, sin tecnicismos innecesarios. Directo y práctico, orientado a resolver la necesidad del cliente rápido. Cordial sin ser informal ni usar exceso de muletillas o emojis.
