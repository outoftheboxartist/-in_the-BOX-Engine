# The Waterline
Nine viewer-driven poses. Three fish follow the same lateral trajectory as three birds. The full center pose is only the silver waterline. The optical phase order in the rear interlace is [4,5,6,7,8,0,1,2,3] so walking left-to-right reads the source poses in narrative order.
    
Panel 241.3 × 190.5 mm. Nominal closed gap 31.75 mm, calibration 600 mm measured to the rear plane. Slit pitch 5.4 mm with a 0.54 mm aperture and 9 frames (0.60 mm band). A step of 11.34 mm changes one pose. The physical panel or Cricut has not been checked; a small masking test is advised before fabrication.

The editable project is in dist/the-waterline-project.json. The view is the existing engine with a new Project Library entry, not a new app. The vector drawing generator requires Python, Pillow and Inkscape. Run poses.py in the authoring folder to regenerate the source frames; project.py is the one-time packing script (adjust its OUT for your checkout).
