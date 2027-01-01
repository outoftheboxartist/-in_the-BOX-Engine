# In The Box Engine — notes for any AI agent or contributor

This branch (`loading124`) is the complete, plain-file source of the December 31 "loading124 with image folders" build. Nothing is packed or generated: edit files in place, commit, push.

## Layout

| Path | What it is |
| --- | --- |
| `web/` | The whole site, served as static files. `index.html` is the Project Library; `editor.html` is the workbench. |
| `web/project-library.mjs`, `web/project-library.css` | Home page logic and styles. |
| `web/image-folders.mjs` | Image folders panel on the home page. |
| `web/workbench-live/` | Editor modules. The active editor bundle is `index-trace-registered-v1.js` (built output; its source is not in this repo). |
| `web/workbench-live/layer-list.mjs`, `layer-list.css` | Create's layer list, in-row zone settings, and the screen-only see-through preview. Plain source. |
| `web/halftone-studio/import-studio.mjs`, `.css` | Image import screen (Shapes and Slits tabs, one Add button). Plain source. |
| `web/workbench-live/cloud-projects.mjs`, `local-projects.mjs` | Cloud sync client and on-device (IndexedDB) project store. |
| `worker/index.mjs` | Account-scoped storage API (`/api/project-cloud/...`), written for Cloudflare Workers + R2. |
| `scripts/build-cloud.mjs` | Builds `dist/` for the original ChatGPT Sites / Cloudflare host. |
| `authoring/` | Tests (`*.test.mjs`), design notes, experiments, archived builds. |
| `.openai/hosting.json` | Config for the original ChatGPT Sites host. |
| `vercel.json` | Vercel config: serves `web/` as-is, no build step. |

## Rules

- Preserve the existing design, project IDs and server-side account isolation.
- Never put authentication tokens or user data in client source.
- Never trust identity supplied by the browser. `worker/index.mjs` trusts the `oai-authenticated-user-id` header only because the original platform injects it; on any other host, strip that header from incoming requests and set it from a verified session.
- The bundled artwork in `web/*-project.json` is the owner's; do not alter it unless asked.

## Run and test

```sh
npx serve web            # local static preview (no sign-in, no cloud)
node --test authoring/image-folders.test.mjs authoring/cloud-projects.test.mjs authoring/project-loading.test.mjs
node scripts/build-cloud.mjs   # only for the ChatGPT Sites / Cloudflare host
```

The wider `authoring/` suite has five known pre-existing failures.

## Hosting status

- **Live site:** https://inthebox-engine-loading124.vercel.app (Vercel project `inthebox-engine-loading124`).
- **Publishing changes:** pushing does NOT update the site yet, because Vercel's GitHub connection was failing when this was set up. Push to `loading124`, then redeploy the latest production deployment in Vercel. Its build clones the newest `loading124` from GitHub and serves `web/`.
- **To make pushes publish automatically:** the owner reconnects GitHub in Vercel, then links this repo to the project with production branch `loading124`. The `vercel.json` here is ready for that; clear the project's "Build Command" and "Output Directory" overrides so it applies.
- **Vercel (static):** `web/` deploys with no build. Library, editor and on-device projects work.
- **Not yet ported to Vercel:** sign-in and cloud storage. The client calls `/api/project-cloud/*`, which does not exist on Vercel, so the app falls back to on-device projects. `/signin-with-chatgpt` is rewritten to `web/signin.html`, a notice page.

### To finish the port (next task)

1. Add a Vercel Function that wraps `api()` from `worker/index.mjs` (rewrite `/api/project-cloud/:path*` to it).
2. Give it a `BUCKET` adapter over Vercel Blob (private store). R2 calls used: `list` (with `customMetadata`), `get`, `head`, `put` with `onlyIf` ETag conditions. Blob has ETags and `ifMatch` but no custom metadata, so metadata needs sidecar objects.
3. Vercel Functions cap request bodies at 4.5 MB. Projects (up to 90 MB) and images (up to 20 MB) need direct-to-Blob client uploads for anything larger.
4. Add sign-in (passkeys were the owner's first choice, "remove if it causes issues"), a signed HttpOnly session cookie, and set the trusted identity header from that session only.

## Left out of this branch

21 older, unreferenced editor bundles (`web/workbench-live/index-*.js`, about 190 MB). They remain in the owner's original archive and in the private repo `-INTHE-_BOX` (branch `loading124-folders`).
