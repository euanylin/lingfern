---
title: "英語の句構造解析器 Stanza"
description: "句構造解析モデルと端末での実行に必要なファイルを確認します。"
---

オプションのブラウザエンジンは、Stanford NLPの英語PTB3-revisedキャラクターLMチェックポイント（10億文字モデル2つ）を使用し、チェックポイント内のConLL17語ベクトルを設定された250,000項目まで制限して使用します。[Stanfordモデルリポジトリ](https://huggingface.co/stanfordnlp/stanza-en/tree/v1.13.0/models)ではApache-2.0が宣言されています。[Stanzaライセンス](../../../public/licenses/stanza/LICENSE)。

Lingfernのポートは、ニューラル操作をONNXに変換し、選択された重みを符号付き8ビットストレージに量子化する。ブラウザでは、Stanzaの順序付きグリーディー遷移制約が保持される。別途インストールされたUDPipeパッケージは、単語とPenn Treebank POSタグを提供する。パーサーは移動リンクまたはトレースを発行しない。編集者は語の保存を検証し、移動を含む場合でも既存のルールツリーを保持する。

モデルはCPU用WebAssemblyビルドの[ONNX Runtime Web 1.31.1](https://registry.npmjs.org/onnxruntime-web/1.31.1)でローカルで実行されます。[MITライセンス](../../../public/licenses/onnxruntime-web@1.31.1/LICENSE)および[第三者の通知](../../../public/licenses/onnxruntime-web@1.31.1/ThirdPartyNotices.txt)。
