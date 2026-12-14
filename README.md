# Vase Mode Generator

Design vases and bowls for 3D printing and download them as STL.

**Open the app:** https://pdaa.github.io/vase-mode-generator/

## How to use it

1. Pick **vase** or **bowl**, and set the height, width and wall.
2. Shape the outline in the **profile** editor: drag the points sideways for width, and up or down for height.
3. Shape the sides with **cross-section**, **ridges**, **pattern** (square, triangle, hex or low-poly), **twist**, **bands** and **wobble**.
4. **Cutout** cuts holes through the wall: **voronoi** (Organic goes from sharp cells to rounded, webbed holes; Random from honeycomb to irregular) or **holes** in a grid (round, square, diamond, triangle, hex, slot or drop, with size, count and brick offset). The wall and the material between the holes always stay thick enough to print.
5. Or press **Randomize** for a new design. **Back** goes to the previous one.
6. Press **Download STL**.

## Printing

- **Single wall:** print in vase mode (Cura "Spiralize Outer Contour", PrusaSlicer, Bambu Studio and Orca "Spiral vase"), with 3-5 bottom layers.
- **Thick wall (0.8-5 mm) and cutouts:** print normally with no infill. The app tells you how many walls to use.
- **Safe mode** is on by default. It changes the design so it prints without sagging or gaps. Set your **line width**, **layer height** and **max overhang** under Print check so it matches your printer.
- Purple areas in the preview are too steep to print well.

**Copy link** saves the exact design as a link you can share or come back to.
