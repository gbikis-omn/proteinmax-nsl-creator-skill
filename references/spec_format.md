# Spec format (spec.json)

One JSON file per newsletter, in its workspace folder. Header (free shipping bar, logo, 4-tab menu) and footer are added automatically, so the spec holds only the body.

## Top level

| Field | Required | Meaning |
|---|---|---|
| `code` | yes | File prefix, e.g. `NL12_Christougenna`. Latin letters, digits, `_`. |
| `title` | no | Internal title for the preview page. |
| `utm` | yes | `utm_campaign` value, e.g. `nl12_christougenna`. `utm_source=newsletter&utm_medium=email` are added to every link automatically. |
| `subject` | yes | Email subject (one emoji at the start is the ProteinMax habit). |
| `preheader` | yes | Preview text. |
| `note` | no | Internal note shown on the preview page, never in the email. |
| `blocks` | yes | The body, top to bottom (list below). |

## Product content

Every product text (card `short`, `sub`, `tag`, `kicker`, `bullets`, `body`, hero `subtitle`/`badge`) must come from that product's page on proteinmax.gr. `fetch_data.py` saves it in `content/<ID>.md`, and `check_content.py` checks the figures against it.

## Placeholders, usable in any text

- `{{price:IM2551}}` → the price the customer pays today (sale price if there is one), e.g. `129,90€`.
- `{{old:IM3095}}` → list price before the discount.
- `{{save:IM2551|IM2321,IM2321}}` → how much cheaper the bundle is than buying the parts separately.

Never type a price by hand: a typed price goes stale and is not checked. Use a placeholder.

## Emphasis

In `text`, `subtitle` and similar: `**words**` become SemiBold red (on the hero subtitle: Bold in the text color). `\n` forces a new line.

## Links

| Form | Becomes |
|---|---|
| `product:IM2551` | the product page (from the feed, without parameters) |
| `products:IM2551,IM9120,IM3820` | a site search showing exactly these products (CS-Cart `pid=` list) |
| `/paketa-el/` | a page on proteinmax.gr |
| `https://...` | as is |

Product cards and wide cards link to their own product automatically.

## Blocks

### `banner`: an existing site banner as the hero
`{ "type": "banner", "url": "https://www.proteinmax.gr/images/promo/48/2074444356.webp", "link": "/prosfores-el/", "alt": "..." }`
`prepare_images.py` downloads it and adds `"file"`. Banner URLs: home page carousel (`images/promo/...`).

### `hero_product`: big title + 1 or 2 product photos + price burst (like NL01)
Fields: `kicker`, `title1` (≈8 characters max at the default 150px), `title2` (red, ≈12 characters at 104px), `title1_size`, `title2_size`, `subtitle`, `images` [front ID, back ID], `badge` (black tag on the photo, e.g. "2x 2KG"), `price_label`, `price_id` (or `price_text` with a placeholder), `price_note`, `cta`, `link`, `alt`, `bg` ("dark" for black).

### `hero_text`: title-only hero
Fields: `kicker`, `title1`, `title2` (red), `title_size` (default 84), `text`, `cta`, `link`, `alt`, `bg`.

### `intro`: short paragraph, optional titles and red title bar
Fields: `title`, `title2` (red), `text`, `title_bar`, `link`, `alt`, `bg` ("white" | "dark" | "grey" | hex).

### `title_bar`: red slanted section title alone
Fields: `label`, `link`, `alt`, `bg`.

### `wide_card`: one product, full width, photo left, text right
Fields: `id`, `short` (display name), `kicker`, `bullets` [..], `body`, `save_vs` [IDs of the parts] + `"save_as": "save"` (black "ΚΕΡΔΙΖΕΙΣ x€*" next to the price), `btn`, `accent`, `height`, `bg`.

### `grid`: product cards, 2 per row
`items`: IDs, or objects `{ "id", "short", "sub", "tag", "save_vs": [..], "photo": 2 }`. `photo: N` uses the N-th photo of that product's gallery on its own site page instead of the feed image (e.g. `2` = the flavour photo on Immortal pages). Open the photos first to pick N. `wide_card` takes `photo` too. `save_vs` puts "ΚΕΡΔΙΖΕΙΣ x€*" in the tag. A discount badge (-15%) appears by itself when the product has a sale price. Fields: `bg` ("dark" for BF style), `card_height` (default 560), `btn` (default "ΑΓΟΡΑ"). Odd count: the last row gets an empty right cell.

### `cat_bars`: alternating red / white slanted category bars (BF style)
`cats`: `[{ "label": "ΠΡΩΤΕΪΝΕΣ", "link": "/proteini/", "img_id": "DY0633" }]`, `bg` (default black).

### `features`: 2x2 icon + big word + small text
`items`: `[{ "icon": "check", "big": "27g", "small": "πρωτεΐνης ανά μερίδα" }]`. Icons: check, bolt, drop, leaf, dumbbell, clock, brain, heart, gift, box, star, shaker, sugar.

### `tip`: grey box with a star icon
Fields: `label` (default "Proteinmax Tip:"), `text`, `link`.

### `cta`: closing red bar "ΑΝΑΚΑΛΥΨΕ ... ΣΤΟ PROTEINMAX.GR"
Fields: `note` (small grey text above, e.g. the * explanation or exclusions), `line1`, `line2` (default "ΣΤΟ PROTEINMAX.GR"), `icon`, `link`, `bg`.

### `note`: small grey text alone
Fields: `text`, `bg`.

## Full example
`examples/nl01_paketa_immortal.json` (the NL01 bundles newsletter of 24/11/2026, rebuilt with placeholders).
