import { defineConfig } from "tsup";

export default defineConfig({
  entry: {
    index: "src/index.ts",
    "components/index": "src/components/index.ts",
  },
  format: ["esm"],
  dts: true,
  clean: true,
  sourcemap: true,
  target: "es2022",
  splitting: false,
  external: ["preact", "preact/hooks", "@quartz-community/types"],
  outDir: "dist",
  platform: "node",
  esbuildOptions(options) {
    options.jsx = "automatic";
    options.jsxImportSource = "preact";
  },
  esbuildPlugins: [
    {
      name: "text-loader",
      setup(build) {
        // *.inline.ts подключаются как текст: это код, который выполняется в браузере
        build.onLoad({ filter: /\.inline\.ts$/ }, async (args) => {
          const fs = await import("fs");
          const ts = await import("typescript");
          const source = await fs.promises.readFile(args.path, "utf8");
          const js = ts.transpileModule(source, {
            compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.None },
          }).outputText;
          return { contents: js, loader: "text" };
        });
      },
    },
  ],
});
