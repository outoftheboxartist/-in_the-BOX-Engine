# Detail brush and free pan

- Prior limitation: the 768-pixel pose canvas and zoom-independent brush width made fine marks look chunky at high zoom; the hand tool could not pan at Fit.
- Revised: 1536-pixel working canvas, zoom-aware brush diameter, and extra pointer samples where supported. Fits saved poses to the existing file size limit.
- Pan now supports both axes (including diagonals) at any zoom. Two-finger pinch-and-pan preserves the anchor; a second finger cancels tentative ink without erasing the committed pose.

Chrome verification: brush motion saved through the normal drawing UI at 1× and 24×, diagonal drag translated the viewport +63 px horizontally and -44 px vertically without ink, and Fit reset the transform. The archived editable sample raster is 1536 × 1213; the two horizontal strokes occupy 19 and 3 raster rows at the same brush slider setting. Real Android multi-touch was not exercised.
