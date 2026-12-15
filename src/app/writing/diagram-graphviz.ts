import { Graphviz } from '@hpcc-js/wasm-graphviz';

// Only this worker loads the engine. The caller sanitizes SVG before display.
self.onmessage = async ({ data }: MessageEvent<string[]>) => {
  const graphviz = await Graphviz.load().catch(() => undefined);
  for (const source of data) {
    let svg = '';
    if (graphviz && source && source.length <= 200_000) {
      try {
        const result = graphviz.dot(source);
        if (result.length <= 2_000_000) svg = result;
      } catch { /* Keep malformed diagrams as source. */ }
    }
    self.postMessage(svg);
  }
};
