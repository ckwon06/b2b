// essentia.js ships types for its core API only under its own path, so these name the two files b2b loads.
declare module 'essentia.js/dist/essentia-wasm.es.js' {
  export const EssentiaWASM: unknown
}

declare module 'essentia.js/dist/essentia.js-core.es.js' {
  export { default } from 'essentia.js/dist/core_api'
}
