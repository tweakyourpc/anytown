export default [{
  files: ['**/*.js', '**/*.mjs'],
  rules: {
    'no-unused-vars': ['error', {argsIgnorePattern: '^_'}], 'no-unreachable': 'error',
    'no-dupe-keys': 'error', 'no-duplicate-case': 'error', 'no-const-assign': 'error',
    'no-fallthrough': 'error', 'no-undef': 'error', 'no-redeclare': 'error', 'no-self-assign': 'error'
  },
  languageOptions: {globals: Object.fromEntries(('__WALL__ __HOMES__ __LOOKS__ __WATER__ Event __RELAY__ __MAPS__ __WORKER__ __FLIGHTPACK__ __DCMETRO__ __SUBWAY__ __DCMONUMENTS__ __DCSTATUES__ Worker document window performance location navigator localStorage indexedDB matchMedia Image ImageData Audio AudioContext SpeechSynthesisUtterance HTMLInputElement HTMLButtonElement speechSynthesis setTimeout clearTimeout cancelAnimationFrame requestAnimationFrame console crypto devicePixelRatio fetch atob btoa URL URLSearchParams AbortController AbortSignal Response Blob File FileReader DecompressionStream CompressionStream DOMParser Path2D TextDecoder OffscreenCanvas screen process Buffer structuredClone Intl globalThis CustomEvent').split(' ').map(k=>[k,'readonly']))}
},{
  // Shapes name every part, also the ones nothing else is attached to.
  files: ['src/engine/shapes/*.js'], ignores: ['src/engine/shapes/kit.js'],
  rules: {'no-unused-vars': 'off'}
}]
