# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

## Development

Install the app dependencies, then start the app and API server with:

```sh
npm install
npm run dev
```

The dev command runs Vite and the API server together. If either process exits, the other is stopped.

In development, Vite proxies `/api` requests to the API server. For a separately hosted interface, configure the API's `CORS_ORIGINS` environment variable as a comma-separated list of exact allowed origins (for example, `https://app.example.com`). The default allows only `http://localhost:5173`; credentials are not enabled.

The server uses Drizzle ORM with the SQLite database at `run-data.db` in the project root. Set `DATABASE_PATH` to override the database file. Define tables in `database/schema.ts`, generate migrations with `npm run db:generate`, and apply them with `npm run db:migrate`.

## Import graph-coloring problems

Run `npm run import:problems` to download the instances listed on the [DIMACS graph-coloring page](https://mat.tepper.cmu.edu/COLOR/instances.html) into `problems/`. Binary `.col.b` files are translated to DIMACS `.col` text format with a TypeScript port of `bin2asc` from `scripts/binformat.shar`. The importer records each file's SHA-256 hash, vertex and edge counts, and known optimal coloring in the `problems` table. It can be rerun safely to refresh those records.

The importer creates the `problems` table from `database/schema.ts`'s current shape if it is missing; existing tables and data are left intact. Set `DATABASE_PATH` to use a different existing SQLite database.

Run `npm run convert:problem` to convert `problems/gc_1000.txt` to `problems/gc_1000.col`. To convert another edge-list text file, pass its path and optionally an output path: `npm run convert:problem -- input.txt output.col`. The text format uses the first non-empty line for the vertex count, followed by one undirected edge (`vertex vertex`) per line. The exported `convertEdgeListToDimacs`, `normalizeDimacs`, and `translateBinaryDimacs` functions in `scripts/problem-converters.ts` are also available for use from other TypeScript scripts.

Uploads accept `.txt`, `.col`, and `.col.b` files. Text and binary uploads are converted to validated `.col` files before they are saved; `.col` uploads are validated and normalized as well.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
