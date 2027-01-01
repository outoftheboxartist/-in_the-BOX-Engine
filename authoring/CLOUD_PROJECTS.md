# Cloud projects (existing test engine)
 
Project library keeps local IndexedDB records; users explicitly choose Sync this browser after ChatGPT sign-in. Anonymous users continue local-only. Each account is scoped by its platform identity. Cloud saves retain exact card JSON, including Blob/File draft sources, gzip-compressed, with an account-checked origin-restricted API. Named revisions use content-addressed device keys; each device has a distinct rolling recovery slot. Cloud lists are refreshed when the tab regains focus and periodically. Offline or failed uploads preserve the local copy, and retry while the page is active. Older named revisions remain accessible in cloud storage.
 
Recovery: open the exact browser/origin where the work was created and choose Cloud projects in Project Library to migrate. The Witness demo is at /?demo=witness; this is the built-in optical FX design, not necessarily a user's edited copy.
 
Limits: 90 MB compressed per upload, cloud project names are display-only metadata, cloud list does not show preview thumbnails, no cloud deletion/version pruning. No data is removed from IndexedDB. Existing other Site origins cannot be read by this Site automatically; export/import JSON from those origins if needed.
 
Run node --test authoring/cloud-projects.test.mjs for storage API regression tests. Build using node scripts/build-cloud.mjs. Original optical tests may have pre-existing failures.
