# [inthe]BOX workbench identity

The original app's visual reference is the black, mono, high-contrast workbench. Preserve the existing metallic cruciform and the artwork/gallery itself. Never use interface color to overlay or recolor an artwork surface.

Use a charcoal or black panel system, thin neutral dividers, white input values, and the existing JetBrains Mono stack. Let a few colors encode distinct operations rather than making every card or action the same color:

- Electric cyan (#00f0ff): canvas, reference placement, slit opening/reveal, selected layers and library cards.
- Hot pink (#ff007f): pose/frame count, SVG upload, drawing and direct edit actions. Light pink text on black keeps compact labels readable.
- Amber (#ffb800): color-island trace, slit pitch, palette and timing controls.
- Violet is an occasional guide or path accent, not a wash over the whole editor.

Keep subtle registration/scanline details stationary. Keep layout, hit areas, focus order, dark viewport and the user's project data out of a styling change.

## Editor as the reference

Use the user's original annotated Editor screenshot for the look of the complete header and the two side panels; ignore the red markup and preserve the current layout. New buttons should use solid flat charcoal rather than a pale blue fill or soft outer glow. Retain the original small mono labels with enough contrast to read. The Project Library uses compact thumbnails with separate black name/count footers, cyan counts, and a flat cyan selected edge. Freeform and Undo/Redo visuals are excluded from this pass.

The Workbench's JetBrains Mono is bundled locally (OFL-1.1, see src/assets/fonts) so the same typeface loads in the private preview even without Google Fonts.
