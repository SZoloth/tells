// Page init script: stands in for the extension APIs check.js reads, so the built checker page runs over http.
window.chrome = Object.assign(window.chrome || {}, {
  runtime: { getURL: (path) => `/${path}` },
  storage: { session: { get: async () => ({}), remove: async () => {} }, sync: { get: async (defaults) => defaults } },
});
