import next from "@next/eslint-plugin-next"
import ts from "typescript-eslint"
import hooks from "eslint-plugin-react-hooks"
export default [
  {
    ignores: [".next/**", "coverage/**", "next-env.d.ts", "public/vendor/**", "runtime/kokoro/**"],
  },
  ...ts.configs.recommended,
  {
    files: ["**/*.{ts,tsx}"],
    plugins: { "@next/next": next, "react-hooks": hooks },
    rules: {
      ...next.configs.recommended.rules,
      ...next.configs["core-web-vitals"].rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/no-explicit-any": "error",
    },
  },
]
