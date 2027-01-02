export const pageRoute = (path: string) => /^\/(introduction|start|today|progress|writing|library(?:\/(?:dictionary|saved|ipa|grammar|history|trees))?|settings(?:\/(?:about|assistant|growth))?|learn\/[^/]+)$/.test(path);

export const learningRoute = (path: string) => path.startsWith('/learn/') && pageRoute(path);

export const canonicalPagePath = (path: string) => path.endsWith('/') && pageRoute(path.slice(0, -1)) ? path.slice(0, -1) : undefined;
