# Brand assets — Osama Group

## Official logo

The client-supplied official logo is stored unchanged at:

```text
public/brand/597931833_122103347811159683_7836266682482185834_n.jpg
```

- Original file: 1079 × 1080 px JPEG, square canvas with a dark background.
- The horizontal Osama Group lockup sits centred inside that square.
- The file has not been redrawn, recoloured, stretched, resized, or replaced.

`components/brand/brand-lockup.tsx` exposes `BRAND_LOGO_SRC` and renders the
official file with `next/image`, `fill`, and `object-cover` inside a wide window.
Because the source is square, `object-cover` scales it uniformly and centre-crops
the empty vertical margins around the lockup. The image's internal proportions
are preserved. The sidebar uses this lockup at 200 × 46 px; the branded 404 uses
the same component at a larger size.

The source JPG remains the single official logo asset. Temporary placeholder
logos and placeholder favicons have been removed.

## Derived interface icon

`public/brand/osama-group-icon.png` is a crop of the “O” mark taken from the
official JPG. It is used only as a favicon/browser icon so the full horizontal
lockup is not forced into a tiny square. It is not a replacement logo and is not
used as the main brand lockup.

`public/favicon.ico` was regenerated from the same derived mark. Both are wired
through the `icons` metadata in `app/layout.tsx`.

## Replacing assets

If the client supplies a new official logo:

1. Replace the JPG (or add a new file) and update `BRAND_LOGO_SRC` in
   `components/brand/brand-lockup.tsx`.
2. Keep the original aspect ratio and do not apply filters, gradients, or colour
   changes to the official asset.
3. Adjust the wide window dimensions in `brand-logo.tsx` only if the new lockup
   needs different breathing room — never stretch the image.
4. If a dedicated square icon is supplied, replace `osama-group-icon.png` and
   regenerate `favicon.ico`; otherwise keep the derived “O” crop.
