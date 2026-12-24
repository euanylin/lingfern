---
title: "Origem das habilidades de pesquisa em linguística aplicada"
description: "Consulte a versão original das habilidades usadas em Escrita, as adaptações para o navegador, o processo de verificação e os créditos do projeto."
---

Esta adaptação do navegador utiliza o [commit upstream 03d44e3](https://github.com/euanylin/applied-linguistics-research-skill-pack/tree/03d44e3b5fc80066862146d348650270cdda707a). O material upstream mantém seus termos originais. A licença Lingfern não o relicenseia.

Para reproduzir a fonte, execute `python3 scripts/build_skill_pack.py` em um checkout limpo desse commit, em seguida `python3 tests/verify_package.py --archive outputs/distribution/applied-linguistics-skills.pyz`. O SHA do instalador 256 é `680357273c093c854a245f291467c61a79dc4aec4e379a2b75385bc25f2b0076`.

- As entradas 13 utilizam os nomes e descrições das habilidades do instalador. As instruções para o navegador substituem os comandos do shell locais por orientações de tarefas e as dimensões de revisão provenientes de `scripts/decisions.py` (`TASKS`). Mantenha a ordem de registro Lingfern existente para preservar os IDs de habilidade salvos.
- As referências combinam orientação para projetos com `AXES`, `CONTRASTS` e as verificações de seção e resumo paralelos do `scripts/writing_rules.py`. O modelo aplica esses elementos ao texto fornecido. O navegador não executa verificações em Python.
- Os arquivos de jornal representam os cinco conjuntos parciais de regras em `payload/journals/*.json`. Mantenha a categoria, origem, data, aplicabilidade e status de verificação de cada regra ao atualizar. Um snapshot não pode estabelecer a conformidade atual.
