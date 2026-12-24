---
title: "Charniak 成分分析器与英语 WSJ 模型"
description: "追溯 BLLIP 中的第一阶段分析器和英语模型，说明浏览器移植时保留的组件、参数转换与许可条款。"
---

Lingfern 使用 [BLLIP 发行版](https://github.com/BLLIP/bllip-parser/tree/0eb1ed848a7be0f222e23d451d786a6a0ac24e08)中的第一阶段 Charniak 分析器和英语 WSJ 模型。`first-stage/DATA/EN` 下的模型文件与[浏览器移植版](https://github.com/antimatter15/charniak-emscripten/tree/786e47c7ffdffd67ddaaea43d698f535f39c245c)中的对应文件逐字节一致。许可和署名见 [Apache-2.0](../../../public/resources/tree-constituency-v1/LICENSE.txt) 和 [NOTICE](../../../public/resources/tree-constituency-v1/NOTICE.txt)。此资源包只包含随 BLLIP 提供的模型，未包含重排序器和单独发布的其他模型。

Kevin Kwok 将分析器移植到了浏览器。[修改后的绑定代码](../../../public/tree-parser/charniak-binding.cpp)修复了旧示例中解引用空指针的问题，并在使用后释放输入对象。经 gzip 压缩的 `model.bin` 按 Emscripten 的预加载布局保存原始英语模型文件。SHA-256 校验值为 `f4e5a31887832b735dde42c927f0c2163a3cb5f4bcbcacba715c7847e91b739e`。运行时组件的声明见 [Emscripten](../../../public/resources/tree-constituency-v1/LICENSE-emscripten.txt)、[musl](../../../public/resources/tree-constituency-v1/LICENSE-musl.txt)、[libc++](../../../public/resources/tree-constituency-v1/LICENSE-libcxx.txt) 和 [libc++abi](../../../public/resources/tree-constituency-v1/LICENSE-libcxxabi.txt)。

这个可选资源包在同源 Web Worker 中运行。编辑器对照原句核对树中的单词，并将能识别的助动词标签转换为 Penn 格式的词性标签。如果助动词标签有歧义、文本格式有误或原文发生变化，编辑器会改用规则分析。规则分析识别出移位语迹时，编辑器会保留该分析结果。其他类型的树各有相应的生成方式。

使用 Emscripten 6.0.1。下载并解压上文链接的浏览器移植版，将 `port` 设为解压目录的绝对路径。在 Lingfern 根目录运行以下命令。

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

将 `parser.mjs` 安装为 `/tree-parser/charniak-v1.js`，再将 `parser.wasm` 和 `model.bin` 放入此资源目录。
