# Design system

Mirá uses the **Noir Cinema** style: a dark room with warm gold, so the artwork stands out like at a premiere. The values live in [`packages/ui-tokens`](../packages/ui-tokens/src) and every app (native, web, Smart TV, admin) reads them from there. Change a value in the package, not in an app.

Source: Lovable prototype `Pablo-Cofalt/cineverse-design-studio`, model 01. The prototype shows the placeholder name "Estela"; the app is called **Mirá** for now.

## Brand

- Wordmark: `MIRÁ.` in Sora semibold, uppercase, letter spacing 0.35 em. The final dot is gold (`primary`).
- Short mark: `M` in Sora bold, gold. Used in the tablet rail and as a draft app icon.
- Name and logo are provisional. Nothing else depends on them.

## Color

Dark theme only. A light theme would glare on a TV at night.

| Token                    | Hex              | Use                                             |
| ------------------------ | ---------------- | ----------------------------------------------- |
| `background`             | `#0F0D0C`        | App background                                  |
| `card`                   | `#1A1816`        | Cards, panels, TV sidebar                       |
| `surface2` / `secondary` | `#272320`        | Secondary buttons, chips, inputs                |
| `muted`                  | `#211F1C`        | Table headers, progress track                   |
| `foreground`             | `#F2EEE7`        | Main text                                       |
| `mutedForeground`        | `#9E978E`        | Metadata, inactive navigation                   |
| `primary`                | `#DA9E3F`        | Gold: main action, active item, progress, focus |
| `primaryForeground`      | `#0F0D0C`        | Text on gold                                    |
| `accent`                 | `#751E2D`        | Burgundy: "EN VIVO" badge, live dot, avatar     |
| `border` / `input`       | `#36322D`        | Dividers, field borders                         |
| `destructive`            | `#FF6467`        | Errors                                          |
| `glow`                   | `#DA9E3F` at 35% | TV focus glow                                   |

Rules:

- Gold means "you can act here" or "this is selected". Keep it scarce: one primary button per screen.
- Burgundy is only for live content.
- Every text/background pair in `textPairs` passes WCAG AA (4.5:1); the tests check it.
- While artwork loads, show one of `placeholderGradients` instead of a black box.

## Typography

| Role                                  | Font    | Weight                    |
| ------------------------------------- | ------- | ------------------------- |
| Display (logo, titles, channel codes) | Sora    | 600–700                   |
| Body (everything else)                | Manrope | 400–500, 700 for emphasis |

Both are Google Fonts under the Open Font License, so they can be bundled in the apps.

Sizes in px (dp on native):

| Role                    | TV  | PC  | Tablet | Mobile |
| ----------------------- | --- | --- | ------ | ------ |
| Hero                    | 60  | 48  | 36     | 30     |
| Title (rows, sections)  | 24  | 20  | 18     | 16     |
| Body                    | 18  | 16  | 14     | 14     |
| Small (metadata, chips) | 16  | 14  | 12     | 12     |
| Caption (badges)        | 14  | 12  | 11     | 10     |

Small uppercase labels ("BIENVENIDO DE NUEVO", genre over the hero) use gold and 0.25–0.3 em letter spacing.

## Shape and spacing

- Spacing on a 4 px grid.
- Radius: 4 px for buttons, posters and fields; 8 px for cards, the player and the channel guide; fully round for chips and avatars. Noir is almost square on purpose.
- Posters are 2:3. Continue watching and live channels are 16:9.

|                        | TV                 | PC       | Tablet         | Mobile      |
| ---------------------- | ------------------ | -------- | -------------- | ----------- |
| Screen padding (x / y) | 48 / 40            | 40 / 32  | 28 / 24        | 16 / 16     |
| Gap between cards      | 20                 | 16       | 12             | 12          |
| Poster width           | 176                | 144      | 128            | 112         |
| Landscape card width   | 288                | 256      | 224            | 208         |
| Hero                   | 440 high           | 360 high | 360 high       | 4:5 card    |
| Browse grid columns    | 6                  | 6        | 4              | 3           |
| Navigation             | Left sidebar (240) | Top bar  | Icon rail (80) | Bottom tabs |

## TV (10-foot)

- **Focus:** the focused item gets a 3 px gold ring plus a soft gold glow (32 px blur), and posters scale to 1.04. Focus moves in 150 ms. Something is always focused.
- **Safe area:** keep text and focusable items 48 dp from the sides and 27 dp from the top and bottom (Android TV overscan). Backgrounds and artwork can bleed to the edge.
- **Targets:** at least 48 dp. Text never below 14 px.
- **Login:** QR code and short activation code (`mira.tv/activar`, placeholder URL) next to the email form, so nobody types a password with the remote.

## Screens

The prototype defines five screens for each device; build from these:

1. **Login:** split layout. Poster mosaic with the wordmark and tagline on one side, form on the other (stacked on mobile).
2. **Home:** hero with "Reproducir" (primary) and "Más info" (secondary), then rows: "Ahora en vivo", "Seguir viendo" (with progress bar), "Películas populares", "Series para maratonear".
3. **Live TV:** player with "EN VIVO" badge, current show and next one, category chips, channel guide.
4. **Movies:** genre chips and poster grid with rating.
5. **Series detail:** hero with rating, year, age rating and seasons; season tabs; episode list.

## Performance

Visual choices must not cost frame rate on cheap Android TV boxes:

- Animate only `transform` and `opacity`. The focus glow is a static shadow, not an animated one.
- Avoid blur over moving content; use solid or gradient overlays (`posterShade`).
- Load the two fonts with only the weights listed above.
