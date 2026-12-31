# HAAVK decorations

- The two outlines and segmented wordmark in `haavk-shape.ts` were traced from the image supplied by the user. The names and artwork belong to their respective owners. The original screenshot is not bundled.
- `haavk-mark.ts` samples polygon scanlines, assigns gradient colors, and simulates pointer displacement and return. `opening.ts` draws the intro using a distance atlas and animated lighting, with a Canvas 2D fallback. See the [visual references and file-level credits](../../../../REFERENCES.md).
- `critters.ts` and `styles.ts` adapt the bubbles and plankton from [SuperSgdk/DSH-Liquid-Glass-Theme](https://github.com/SuperSgdk/DSH-Liquid-Glass-Theme/tree/98d2873334ce42e5cb26b5031165207d040645b1), inherited from John Wu (WYH66666666), copyright 2026. Their code is AGPL-3.0-only.
- The upstream `whale` preference key is retained for existing installations. It toggles the HAAVK mark only. This version omits the upstream mark data and renderer. See the [original attribution](../../NOTICE).
