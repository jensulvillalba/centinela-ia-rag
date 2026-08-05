# Centinela

Asistente de atención al cliente con IA para Mobiliaria Andina — proyecto para el reto Centinela (Maratón de IA, Ruta N + Smart4AI).

## 1. Qué es y qué problema resuelve

Centinela es un asistente virtual de atención al cliente para Mobiliaria Andina, una pyme ficticia de mobiliario de oficina (escritorios, sillas, estanterías y soluciones de espacios de trabajo). Su objetivo es dar cobertura 24/7 a las consultas más frecuentes de los clientes — precios, disponibilidad, catálogo, políticas de envío, garantía, etc. — respondiendo siempre con datos reales del negocio, sin inventar información cuando no la tiene, y escalando a un asesor humano cuando la consulta lo requiere. Cada conversación queda registrada para que el negocio pueda auditar qué se respondió y detectar huecos de información.

## 2. Cómo ejecutarlo

**Tecnologías usadas:** Node.js con módulos ES (`type: module`), Express como servidor HTTP, la CLI de Claude Code (`claude -p`) invocada como subproceso para el razonamiento (sin el SDK de Anthropic ni API key propia), frontend en HTML/CSS/JS plano, y un log en formato JSON Lines como almacenamiento de trazabilidad (sin base de datos).

Pasos para levantarlo:

1. **Requisitos previos:** tener Node.js instalado y la CLI de Claude Code (`claude`) instalada y autenticada en el sistema.
2. **Setear el proxy del reto:** antes de iniciar el servidor, exportar la variable de entorno `ANTHROPIC_BASE_URL` con la URL de proxy entregada para el reto (y cualquier token asociado). El servidor no la lee directamente: el subproceso `claude -p` la hereda del entorno del proceso de Node, así que basta con tenerla seteada en la misma terminal antes de arrancar.

   PowerShell:
   ```
   $env:ANTHROPIC_BASE_URL = "https://<proxy-del-reto>"
   ```
3. **Instalar dependencias:**
   ```
   npm install
   ```
4. **Levantar el servidor:**
   ```
   npm start
   ```
5. **Abrir en el navegador:** ir a `http://localhost:3000`.

También puede correrse `npm test` para ejecutar `test/probar-consultas.js`, un set de preguntas de ejemplo que cubre ambas rutas de resolución (exacta y razonamiento) y casos de escalamiento, imprimiendo el resultado en consola.

## 3. Arquitectura de decisión

Cada pregunta que llega a `POST /api/chat` pasa por `decidir()` (`src/decide.js`), que sigue este orden:

1. **Saludo genérico.** Si el mensaje es solo un saludo (“hola”, “buenas tardes”, etc., sin contenido adicional), responde con un mensaje de bienvenida fijo, sin consultar ninguna fuente.
2. **Clasificación exacta vs. razonamiento** (`src/clasificar.js`). La pregunta se clasifica como **exacta** solo si contiene una señal explícita de precio, stock, superlativo (“más barato/caro”) o intención de listado (“qué tienen en sillas”, “catálogo de…”). Mencionar una categoría por sí sola (por ejemplo, “¿tiene garantía el escritorio ejecutivo?”) NO activa la ruta exacta, porque no hay una necesidad de dato puntual del catálogo: se resuelve por razonamiento.
3. **Ruta exacta** (`src/exacta.js` + `src/catalogo.js`): resuelve el dato con código 100% determinístico sobre `data/catalogo.json` — sin invocar el modelo. Identifica producto y/o categoría por coincidencia de palabras y filtra el catálogo. Si la pregunta tiene señal de precio/stock pero no logra identificar un producto o categoría real, no adivina: devuelve `null` y el caso se trata como escalamiento.
4. **Ruta de razonamiento** (`src/claude.js`): se arma un contexto con el contenido completo de `data/catalogo.json`, `data/politicas.md` y `data/faq.md` (en ese orden) y se le pasa al modelo vía `claude -p`, con un system prompt que le exige responder en 2-4 frases si el dato está literalmente en el contexto, o devolver un token exacto (`NO_TENGO_ESA_INFORMACION`) si el contexto no tiene el dato completo y exacto que el cliente necesita.

**Cómo decide escalar.** El escalamiento ocurre en dos escenarios: (a) en la ruta exacta, cuando no se puede resolver sin inventar (producto/categoría no identificado); (b) en la ruta de razonamiento, cuando el modelo emite el token `NO_TENGO_ESA_INFORMACION`, o — como red de seguridad adicional — cuando anuncia el escalamiento con sus propias palabras en vez de usar el token. En cualquiera de los dos casos se sustituye la respuesta por un mensaje fijo (“No tengo esa información disponible en este momento. Un asesor humano se pondrá en contacto contigo para ayudarte”), y la interacción queda marcada como `escalada: true`.

**Criterio de “nunca inventar información”.** El sistema no tiene ningún camino en el que el modelo o el código puedan rellenar un vacío de datos con una suposición: en la ruta exacta, la ausencia de coincidencia devuelve `null` en vez de un valor aproximado; en la ruta de razonamiento, el system prompt prohíbe explícitamente deducir precios, plazos, garantías o cobertura no escritos tal cual en el contexto, y ante la duda instruye usar el escalamiento. Las únicas fuentes de verdad son el catálogo, las políticas y el FAQ; si el dato no está ahí, la respuesta siempre es "no lo sé, te conecto con un asesor" y nunca una invención.

**Trazabilidad.** Cada interacción (venga de la ruta que venga) se registra en `logs/conversaciones.jsonl` (`src/logger.js`) como una línea JSON independiente con: `timestamp` (ISO 8601), `pregunta`, `respuesta`, `tipo` (`saludo` / `exacta` / `razonamiento` / `escalamiento`) y `escalada` (booleano). El formato JSON Lines permite auditar el histórico línea por línea, sin necesidad de una base de datos ni de parsear un archivo completo para leer una sola conversación. Para una pyme esto es valioso porque permite, por ejemplo, revisar cuántas consultas se escalaron y por qué (para detectar huecos de información que vale la pena documentar en el FAQ), medir qué proporción de preguntas se resuelve sin intervención humana, y tener evidencia de cada respuesta dada en caso de un reclamo o auditoría.

## 4. Reflexión de proceso

- **SDK de Anthropic vs. `claude -p` como subproceso.** El reto exige no usar el SDK ni una API key propia, así que todo el razonamiento pasa por la CLI de Claude Code invocada como subproceso (`src/claude.js`). El desafío fue hacerlo de forma segura en Windows: los ejecutables `.cmd`/`.bat` no pueden lanzarse directamente sin `shell: true`, pero usar `shell: true` con texto del cliente habría abierto la puerta a inyección de comandos. La solución fue invocar `cmd.exe` explícitamente como comando (no como shell interpretando texto arbitrario) y enviar siempre el prompt por stdin en vez de como argumento, de modo que ningún texto escrito por el cliente viaja como argumento de línea de comandos.
- **Bug de clasificación por categoría.** En una versión temprana, cualquier pregunta que mencionara una categoría del catálogo (por ejemplo, “escritorio”) se clasificaba como consulta exacta, aunque la pregunta real fuera sobre garantía, instalación o cualquier otro tema que solo el modelo podía resolver con el FAQ o las políticas. Esto producía respuestas de "no tengo esa información" para preguntas que sí tenían respuesta, solo que en otra fuente. Se corrigió exigiendo que la ruta exacta solo se active con señales explícitas de precio, stock, superlativo o listado, y que el patrón de listado por categoría solo dispare cuando la categoría aparece pegada a un verbo de existencia (“tienen”, “hay”, “venden”), no en cualquier oración que la mencione.
- **Proceso duplicado del servidor.** El servidor se había lanzado en segundo plano con el operador `&` de Git Bash (`npm start > server.log 2>&1 &`), y ese proceso quedó corriendo sin que nos diéramos cuenta. Más tarde lo reiniciamos de otra forma para agregar logs de diagnóstico, pero el proceso viejo seguía vivo y ocupando el puerto 3000: el navegador seguía hablándole a esa instancia vieja (que siempre escalaba), mientras nosotros revisábamos el `server.log` del proceso nuevo, que nunca recibía ninguna petición. Se diagnosticó con `netstat -ano` para identificar qué PID tenía realmente el puerto ocupado, se eliminó con `taskkill`, y se levantó una única instancia limpia del servidor.
- **Falso positivo de la salvaguarda por el símbolo “?”.** La primera versión de la red de seguridad para forzar el escalamiento revisaba si la respuesta del modelo contenía un signo de interrogación, asumiendo que eso indicaba que el modelo estaba preguntando en vez de responder. Esto rompía casos legítimos: por ejemplo, ante la pregunta de garantía, el modelo daba el dato completo y cerraba con una pregunta de seguimiento válida (“¿te gustaría que te recomiende un producto según tu uso?”), pero esa respuesta correcta se escalaba igual solo por contener un “?”. Se reemplazó ese chequeo por la búsqueda del token exacto `NO_TENGO_ESA_INFORMACION` que el system prompt exige usar únicamente cuando falta el dato, eliminando el falso positivo sin perder la red de seguridad.

## 5. Estructura de carpetas

```
reto1-centinela/
├── data/
│   ├── catalogo.json
│   ├── faq.md
│   └── politicas.md
├── logs/
│   └── conversaciones.jsonl
├── public/
│   ├── index.html
│   ├── app.js
│   └── style.css
├── src/
│   ├── catalogo.js
│   ├── clasificar.js
│   ├── claude.js
│   ├── decide.js
│   ├── exacta.js
│   └── logger.js
├── test/
│   └── probar-consultas.js
├── server.js
├── package.json
└── CLAUDE.md
```

## 6. Licencia

Proyecto académico.
# centinela-ia-rag
Agente de atencion al cliente con IA y RAG local. Maraton de IA, Ruta N y Smart4AI
