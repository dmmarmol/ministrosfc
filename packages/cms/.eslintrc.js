module.exports = {
  root: true,
  parser: "@typescript-eslint/parser",
  parserOptions: {
    project: "./tsconfig.json",
    tsconfigRootDir: __dirname,
  },
  plugins: ["@typescript-eslint"],
  extends: ["eslint:recommended", "plugin:@typescript-eslint/recommended"],
  rules: {
    "@typescript-eslint/no-unused-vars": [
      "warn",
      { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
    ],
    "@typescript-eslint/no-explicit-any": "warn",
    "@typescript-eslint/no-namespace": "warn",
    "no-unused-vars": "off",
  },
  env: {
    node: true,
    es2020: true,
  },
  overrides: [
    {
      // Excluded from tsconfig.json (run with tsx, never compiled), so the
      // type-aware parser has no project for them.
      files: ["src/scripts/**/*.ts", "src/public/scripts/**/*.ts"],
      parserOptions: { project: null },
    },
  ],
};
