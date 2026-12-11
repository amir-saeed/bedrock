/** @type {import("jest").Config} */
module.exports = {
  testEnvironment: "node",
  testMatch: [
    "**/tests/unit/**/*.test.cjs",
    "**/tests/integration/**/*.test.cjs",
  ],
};
