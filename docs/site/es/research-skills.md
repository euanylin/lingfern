---
title: "Herramientas de investigación en lingüística aplicada"
description: "Consulta la versión original de las habilidades de investigación de Escritura, su adaptación al navegador, el método de verificación y los créditos."
---

Esta adaptación del navegador utiliza el [commit de origen 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). El material de origen mantiene sus términos originales. La licencia Lingfern no lo relicense.

Para reproducir la fuente, ejecuta `python3 scripts/build_skill_pack.py` en un checkout limpio de ese commit, luego `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. El SHA del instalador 256 es `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- Las entradas 13 utilizan los nombres y descripciones de las habilidades del instalador. Sus instrucciones para el navegador reemplazan los comandos del shell local por orientación para tareas y las dimensiones de revisión de `scripts/decisions.py` (`TASKS`). Mantener el orden de registro de Lingfern existente para preservar los IDs de habilidades guardados.
- Las referencias combinan guías de proyecto con `AXES`, `CONTRASTS` y las verificaciones de sección y resumen adjuntos de `scripts/writing_rules.py`. El modelo las aplica al texto proporcionado. El navegador no ejecuta verificaciones de Python.
- Los archivos de journal representan los cinco conjuntos parciales de reglas en `payload/journals/*.json`. Mantenga la categoría, origen, fecha, aplicabilidad y estado de verificación de cada regla al actualizarlos. Un snapshot no puede establecer el cumplimiento actual.
