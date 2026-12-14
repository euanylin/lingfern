export const limits = {
  bytes: 2_000_000, asset: 1_500_000, assets: 12, parts: 96, paths: 420, depth: 8,
  numbers: 18_000, dynamicTokens: 1800, svgNodes: 450, motions: 96, pixels: 4_194_304,
} as const;
export const maxZip = limits.bytes + 65536;

