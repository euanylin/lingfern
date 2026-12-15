// Mermaid's default layout is ELK, about 1.5MB. Assistant diagrams use dagre.
export default class ELK {
  layout() { return Promise.reject(new Error('ELK is not included')); }
}
