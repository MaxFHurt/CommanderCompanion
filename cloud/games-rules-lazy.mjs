// Stands in for ./rules-server.mjs in the deployed "games" function (deploy-games.sh swaps the import): the rules engine
// travels gzipped in games-rules-data.tmp.mjs (written by deploy-games.sh) and is unpacked and started on the first request.
import { RULES_GZ_B64 } from './games-rules-data.tmp.mjs';
let ready = null;
async function load() {
  const bytes = Uint8Array.from(atob(RULES_GZ_B64), c => c.charCodeAt(0));
  const code = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
  (0, eval)(code);   // defines the global __ccRules (esbuild --format=iife --global-name=__ccRules)
  return globalThis.__ccRules.rulesServer;
}
export function rulesServer(options) {
  return async function handle(request) {
    if (!ready) ready = load().then(make => make(options));
    return (await ready)(request);
  };
}
