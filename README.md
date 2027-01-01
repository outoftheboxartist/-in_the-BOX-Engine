# [inthe]BOX Engine — loading124

Scanimation and optical-illusion artwork designer: a Project Library home page, the workbench editor, bundled engine projects and private image folders.

This branch holds the full source as plain files. To keep building with any AI agent (Claude, ChatGPT, Gemini, Cursor, ...), point it at this repo and branch and have it read [AGENTS.md](AGENTS.md) first.

- Site files: `web/`
- Storage API: `worker/index.mjs`
- Tests and notes: `authoring/`

```sh
npx serve web
node --test authoring/image-folders.test.mjs authoring/cloud-projects.test.mjs authoring/project-loading.test.mjs
```

Hosting, what works on Vercel today and what is still to port: see [AGENTS.md](AGENTS.md).

The older TypeScript/Vite app lives on the `main` branch.
