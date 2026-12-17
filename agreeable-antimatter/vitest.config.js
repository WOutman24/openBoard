/// <reference types="vitest/config" />
// Unit tests: `npm test` runs them once, `npm run test:watch` re-runs them as you edit.
// getViteConfig gives the tests the same setup as the site (React, JSX), so components can be tested too.
// Tests run in Node by default; a test file that draws components starts with `// @vitest-environment jsdom`.
import { getViteConfig } from "astro/config";

export default getViteConfig({
  test: {
    include: ["src/**/*.test.{js,jsx}"],
    environment: "node",
  },
});
