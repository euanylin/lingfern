import { schemaVerdict } from './mcpValidation';

// Untrusted schema patterns run outside the UI thread with a hard deadline.
self.onmessage=({data})=>self.postMessage(schemaVerdict(data.schema,data.value));
