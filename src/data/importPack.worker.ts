import { inspectResourcePack } from './resourcePack';
import { inspectCommunityPack } from './communityPack';

self.addEventListener('messageerror', () => self.postMessage({ error: 'PACKAGE_MESSAGE' }));
self.onmessage = async (event: MessageEvent<File | Uint8Array>) => {
  try {
    const bytes = event.data instanceof Uint8Array ? event.data : new Uint8Array(await event.data.arrayBuffer());
    // Fall back only during inspection; never retry installation as another format.
    let resource;
    if (!(event.data instanceof Uint8Array)) {
      try { resource = await inspectResourcePack(bytes); } catch { /* Validate alternative formats independently. */ }
    }
    if (resource) self.postMessage({ kind: 'resource', pack: resource }, { transfer: Object.values(resource.files).map(file => file.buffer) });
    else {
      const pack = await inspectCommunityPack(bytes);
      self.postMessage({ kind: 'community', pack }, { transfer: Object.values(pack.media).map(file => file.buffer) });
    }
  } catch (error) {
    self.postMessage({ error: error instanceof Error ? error.message : 'PACKAGE_INVALID' });
  }
};
