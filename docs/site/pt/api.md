---
title: "Configuração da chave de API e do modelo de IA"
description: "Adicione credenciais, selecione o protocolo e teste separadamente a consulta de modelos e a geração de texto para diagnosticar a falta de resposta."
---

1. Em [Configurações](https://lingfern.com/settings) → [Assistente de IA](https://lingfern.com/settings/assistant), escolha **Adicionar chave** na área **Chaves de API**. Confira o provedor e o endereço do serviço antes de inserir a chave no campo específico.
2. Para OpenAI e serviços compatíveis, escolha Chat Completions ou Responses no menu **API** de acordo com as instruções do provedor. Salve e toque em **Obter modelos disponíveis** ou digite o ID fornecido.
3. Em **Modelos por função**, escolha um modelo para a barra lateral. A correção de leitura e escuta pode usar o padrão ou modelos separados.
4. Se concordar em consumir crédito, toque em **Testar geração** para testar uma resposta curta.

## Quando um modelo da lista não responde {#check}

Listar modelos e gerar texto são requisições diferentes. Verifique se a chave está ativa, se o protocolo e o ID estão corretos e se há saldo. Não cole chaves em conversas ou relatos de erros.

Se o modelo for fornecido por outro cliente, [conecte um agente externo](doc:external-agent).

> [!TIP]
> A sincronização comum e o ZIP do perfil não incluem as chaves. Para transferi-las, use **Cópia criptografada das chaves** e guarde o arquivo criptografado separado da senha.
