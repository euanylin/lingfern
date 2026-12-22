---
title: "Charniak 英语成分分析器"
description: "追溯 Charniak 分析器和转换后参数的来源，查阅使用条款。"
---

Lingfern 使用第一阶段 Charniak 分析器以及包含在 [Apache-2.0 BLLIP 分布版](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08) 中的英文 WSJ 模型。路径 `first-stage/DATA/EN` 下的模型文件与 [浏览器版本](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c) 中的文件逐字完全一致。参见 [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) 和 [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)。该包包含捆绑的模型，省略了重排器以及单独发布的模型。

浏览器端口由Kevin Kwok开发。[修改后的绑定](../../../public/tree-parser/charniak-binding.cpp) 修复了旧示例中的空指针解引用问题，并释放了输入对象。gzip压缩的`model.bin`包含原始英文模型文件，采用Emscripten的预加载布局。SHA-256: `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`。运行时提示：[Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt), [musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt), [libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt), [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt).

可选包在同源 Web Worker 中运行。编辑器会将原始词语与模型树进行比对，并将识别出的辅助标签转换为 Penn 格式词性标签。对于存在歧义的辅助标签或格式错误或已更改的文本，则使用规则处理。当规则发现移动迹时，编辑器会保留该分析结果。其他树结构展示方式有其独立的生成路径。

使用 Emscripten 6.0.1, 解压链接的浏览器端口，并将 `port` 设置为其绝对路径。从 Lingfern 根目录开始：

```sh
src="$port/first-stage/PARSE"
printf '%s\n' 'extern "C" void progress_indicator(int, int) {}' > /tmp/charniak-progress.cpp
sources=$(sed -n '/^COMMON_OBJS =/,/^PARSEANDEVAL_OBJS/p' "$src/Makefile" |
  sed -nE 's/^[[:space:]]*([A-Za-z]+)\.o.*/\1.C/p')
(
  cd "$src"
  em++ -std=c++14 -O2 $sources "$OLDPWD/public/tree-parser/charniak-binding.cpp" /tmp/charniak-progress.cpp -I. --no-entry \
    -s DYNAMIC_EXECUTION=0 -s MODULARIZE=1 -s EXPORT_ES6=1 -s ENVIRONMENT=web,worker,node \
    -s INITIAL_MEMORY=134217728 -s ALLOW_MEMORY_GROWTH=1 -s MAXIMUM_MEMORY=201326592 \
    -s 'EXPORTED_FUNCTIONS=["_load_model","_parse_sentence","_set_nth"]' -s 'EXPORTED_RUNTIME_METHODS=["cwrap","HEAPU8"]' \
    --preload-file '../DATA/EN@/model' -o /tmp/parser.mjs
)
gzip -n -c /tmp/parser.data > model.bin
```

安装 `parser.mjs` 为 `/tree-parser/charniak-v1.js`，并将 `parser.wasm` 和 `model.bin` 放入此资源目录中。
