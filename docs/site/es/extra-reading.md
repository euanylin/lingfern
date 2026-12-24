---
title: "Fuentes y criterios de las lecturas complementarias"
description: "Localiza los textos por institución y revisa su ámbito de uso, la clasificación por temas y los requisitos para incluirlos en los paquetes de lectura."
---

[Índice de lectura](../../../content/corpus/additional.json) · [Mapa temático](../../../content/corpus/additional-topics.json) · [Ciclo del agua](../../../content/corpus/usgs-water-cycle.json) · [Revisión de revista](../../../content/corpus/reading-expansion-source-review.json)

## Organismos de origen {#agency-sources}

Ejecuta `node scripts/additional-corpus.mjs --test` para comprobaciones locales sin recolección. Con el archivo archivado disponible, `node scripts/additional-corpus.mjs` reconstruye los registros de NASA, NOAA y USGS desde la raíz del proyecto. Los inputs faltantes de NASA y NOAA se obtienen de sitios oficiales aprobados. Para USGS únicamente usa `node scripts/additional-corpus.mjs --usgs`.

Mantenga las citas y los fragmentos incompletos dependientes de diagramas fuera del banco. No presente extractos ni tareas generadas como publicaciones oficiales de una agencia.

Verifica las copias archivadas en `raw/` contra [provenance](../../../content/corpus/additional/provenance.json) y los términos en `policies/`. Los enlaces activos pueden cambiar. Excluye la navegación, medios de terceros y marcadores de los extractos.

NASA permite el uso factual o editorial con reconocimiento y sin implicación de endos; se mantiene la política oficial de NASA y sus restricciones separadas para medios de terceros, identificadores y atribución de salida de inteligencia artificial. NOAA permite la copia y distribución de su información pública a menos que se indique lo contrario, requiriendo crédito y prohibiendo cualquier atribución o endorsamiento gubernamental engañoso. Ninguna de las fuentes se renuncia como contenido de Lingfern, CC0 o como una afirmación general de dominio público mundial del gobierno. No se distribuyen aquí imágenes, grabaciones, diagramas, videos u otros marcadores de terceros.

Use la revisión del origen conservado para verificar los párrafos incluidos, las exclusiones, los créditos y los hashes. Utilice el esquema de corpus y las comprobaciones del generador para examinar ejemplos de práctica. Interprete la admisión del origen por separado de los niveles del aprendiz, la reproducción instalada y la verificación de despliegue.
