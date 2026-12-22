// Permit DNS hosts only. The Worker also applies its outbound network policy.
const hostPattern=/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

export function publicHost(host:string) {
  return host.length<=253 && hostPattern.test(host) && !/^\d+\./.test(host)
    && !/\.(?:localhost|local|internal|localdomain|lan|home\.arpa)$/i.test(host);
}
