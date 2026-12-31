// The rules half of the "games" Edge Function, bundled on its own by deploy-games.sh (as an IIFE named __ccRules) and
// shipped gzipped inside the function: the rules engine is past Supabase's 5 MB limit for functions it bundles itself.
export { rulesServer } from './rules-server.mjs';
