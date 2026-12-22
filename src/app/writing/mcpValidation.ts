import { CfWorkerJsonSchemaValidator } from '@modelcontextprotocol/server/validators/cf-worker';

const validator = new CfWorkerJsonSchemaValidator();

// Validate the original JSON without coercion, defaults or generated code.
export function schemaVerdict(schema:unknown,value:unknown) {
  if (!schema || typeof schema!=='object' || Array.isArray(schema)) return 'unsupported';
  try {
    return validator.getValidator(schema)(value).valid ? 'ok' : 'invalid';
  } catch { return 'unsupported'; }
}
