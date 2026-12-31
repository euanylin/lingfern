---
title: "Configuración de la clave API y el modelo de IA"
description: "Añade las credenciales, elige el protocolo y prueba por separado la consulta de modelos y la generación de texto para diagnosticar problemas de respuesta."
---

1. En [Ajustes](https://lingfern.com/settings) → [Asistente de IA](https://lingfern.com/settings/assistant), elige **Añadir clave** en **Claves de API**. Comprueba el proveedor y la dirección del servicio. Introduce la clave solo en el campo específico.
2. Para OpenAI y servicios compatibles, elige Chat Completions o Responses en el menú **API** según indique el proveedor. Pulsa **Añadir clave** para guardarla. Para actualizar la lista, pulsa **Obtener modelos disponibles**.
3. Marca los modelos que quieras y pulsa **Añadir modelos seleccionados**. También puedes usar **Introducir un ID de modelo**, escribir el ID del modelo facilitado por el proveedor y pulsar **Añadir modelo**.
4. En **Modelos por función**, elige el modelo del panel lateral en **Escritura**. La corrección de lectura y escucha puede usar un modelo común o modelos distintos.
5. Despliega **Probar generación**, comprueba el modelo y elige **Respuesta de texto**. Si aceptas consumir crédito del servicio, pulsa **Probar generación** para iniciar la prueba.

## Modelos disponibles que no responden {#check}

Consultar la lista y generar texto son solicitudes distintas. Comprueba la activación de la clave, el protocolo, el identificador del modelo y el saldo. No pegues claves en chats ni en informes de errores.

Si el modelo lo proporciona otro cliente, [vincula un agente externo](doc:external-agent).

> [!TIP]
> La sincronización habitual y el ZIP del perfil excluyen las claves. Para trasladarlas, usa **Copia cifrada de claves** y guarda el archivo cifrado separado de la contraseña.
