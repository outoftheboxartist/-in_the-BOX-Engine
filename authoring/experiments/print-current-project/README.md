# Current-project print export

The combined download and individual top/rear PNG exports share the same print compositor and resolution/physical-density encoder. Front PNGs contain the current plate artwork, with the slits transparent. The separate cut SVG is labeled as geometry, not artwork. Preview-only camera, grid display, lighting, and solo/hide do not alter production files.

Built-in library selections persist as the demo query when different from the page default, and export is disabled while the selected project is loading. The tab title and download names use the loaded artwork name. Existing art, dimensions, and project files were not rewritten.

QA opened the 102-zone original, switched to the 154-zone Neon Afterimage, refreshed, and downloaded the ZIP, the top and rear PNGs, and the default cut SVG. All three separate downloads matched the corresponding ZIP files byte for byte. The top shows cyan ink and alpha openings; both PNGs are 2850 × 2250 at 300 DPI, SVG is 241.3 × 190.5 mm with 154 zones, and the print sheet notes the 47.625 mm calibrated gap. Typecheck, 68 unit tests, and the client bundle build also passed.
