export {};

declare global {
  interface Window {
    /** True in the public demo: only bundled sample documents are accepted. */
    __SAMPLE_MODE__?: boolean;
  }
}
