---
name: proteinmax_nsl_creator
description: Creates ProteinMax (proteinmax.gr) email newsletters (NSL) for Omnisend in the ProteinMax look. It produces an editable layered PSD, light ready-to-upload slices, a links/alt CSV with UTM tags and a 600px preview. Product prices, stock and links are taken from Merchant Center (mc-mcp), then the product feed, and checked against the live site. Use it whenever the user asks for a ProteinMax newsletter, NSL, email campaign design, Omnisend email or "φτιάξε newsletter για το proteinmax", or to rebuild or update one of the earlier NL01–NL11 newsletters with fresh prices, even if they don't say PSD or slices.
---

# ProteinMax newsletter creator

You turn a brief (theme, products, message) into a ProteinMax newsletter that a designer can upload to Omnisend as is. The look comes from the 78 real ProteinMax campaigns (`references/style_guide.md`). Three things matter most to the user:

1. **Correct prices and stock.** The rule is Merchant Center → feed → site. A wrong price in an email is a promise the shop has to honour.
   **Product content always comes from the product's own page on proteinmax.gr** (description and features tab). Not from the brief, the feed description, memory or general knowledge. What a newsletter says about a product must be something the shop already says on that product's page.
2. **Light, clean slices.** Small files load fast on mobile. Fewer cuts mean no thin lines between images in Gmail/Outlook.
3. **Nothing goes live by itself.** You never upload to Omnisend or send anything. You prepare the files and the user's team uploads them.

Speak to the user in plain Greek. Email texts are Greek, short, in the ProteinMax tone (see style guide: "Copy & tone").

This skill works the same in Claude Code and in Codex. Below, `<skill>` means the folder this SKILL.md is in, and "open the image" means view it with whatever image viewing your agent has.

## Setup (once per machine)
Run `bash <skill>/scripts/setup.sh`. It needs Node.js 18+ and Python 3.9+, and installs ag-psd, canvas, Pillow and numpy. If a script later fails with "Cannot find module" or "No module named", run setup again.

## Where things go

Make one workspace folder per newsletter, `proteinmax_nsl_<YYYY-MM-DD>_<slug>/`. Put it where the user keeps client work. If they have a `demo-claude` folder on the Desktop, use that. Otherwise ask, or use the current directory. It holds `spec.json`, `mc.json`, `products.json`, `data_check.md`, `content/`, `assets/` (cutouts, banners) and `out/` (deliverables). Run the scripts from `<skill>/scripts/` and give them the workspace paths.

## Steps

### 1. Brief → spec.json
Read `references/spec_format.md` (blocks, placeholders, links) and look at `examples/nl01_paketa_immortal.json`. Write the spec from the brief.

- **Products:** use the feed `id`s (e.g. `IM2551`). If the user names products, find their ids in Merchant Center or the feed first. Don't guess.
- **Prices:** every price in a text is a placeholder (`{{price:ID}}`), never typed by hand. The same goes for savings: use `save_vs` or `{{save:...}}`, which compute "ΚΕΡΔΙΖΕΙΣ" from today's prices. Only claim a saving when the parts really exist as products on the site.
- **Product texts:** at this step, write only the structure and the non-product texts (titles, intro, CTA). Leave product texts (`short`, `sub`, `kicker`, `bullets`, `body`, hero `subtitle`/`badge`) for step 3b, after the product pages have been read.
- **What not to write:**
  - No health claims beyond what the product page says.
  - No competitor logos (brand names in text only).
  - No end date for an offer unless the user gave one.
  - No product facts that aren't on the product page (e.g. mg per serving).
- **Brief vs site:** if the brief and the site disagree, use the site and write it in `note` for the user.

If the brief leaves something open (which flavour, which landing page), ask the user, or make a clearly marked `[ΠΛΑΣΜΑ ΚΕΙΜΕΝΟΥ]` and list it in your final message.

### 2. Merchant Center → mc.json
Use the Omnicliq Merchant Center MCP server (`mc-mcp`, https://mc-mcp.omnicliq.com/mcp) on account **437007201** (ProteinMax). The user must be logged in to it. In Codex that is `codex mcp login mc-mcp`; in Claude Code it is `/mcp`.

If the server isn't available, tell the user. Then either wait for them to connect it, or (only if they agree) continue with `--no-mc`. In that case the report says plainly that Merchant Center was not checked.

1. **Product data:** in one `execute` call, query:
   ```sql
   SELECT product_view.id, product_view.offer_id, product_view.title, product_view.price, product_view.availability, product_view.aggregated_reporting_context_status FROM product_view WHERE product_view.offer_id IN ('ID1','ID2',...)
   ```
   Include every id in the spec: cards, hero images and the parts used in `save_vs`. Use the server's `mc_search_reports` tool with `account_id` and `query`. If the server only exposes `execute`, call it from there: `call_tool("mc_search_reports", {...})`.
2. **Save the rows:** write them to `<workspace>/mc.json` as `{"rows": [...]}`.
3. **Feed URL:** read it from `mc_read(resource_type="data_sources", account_id="437007201")`. It is the `fetch_uri` of the file data source. Pass it to the next step with `--feed-url`, or set `PROTEINMAX_FEED_URL`. Don't write it into files you deliver or into this skill, because it contains the shop's cron password. Without Merchant Center access, ask the user for the feed URL.

`product_view` has no product link or full image. Those come from the feed. Don't use `mc_read products` for many products: it can hang for minutes.

### 3. Feed + site check → products.json
```bash
python3 fetch_data.py <ws>/spec.json --mc <ws>/mc.json --feed-url '<url>'
```
It reads the feed, opens every product page, compares the three sources and writes `products.json` and `data_check.md`.

- **Exit code 2 means the sources disagree.** Typical cases:
  - Merchant Center hasn't picked up a new price yet.
  - Out of stock.
  - The id is missing from the page.
- **On exit code 2:** stop and show the user the table and the list from `data_check.md`. Ask how to proceed:
  - wait for Merchant Center,
  - use the site price,
  - or drop or replace the product.

  The site price is what the customer will see, so it is used in the design, but the decision is the user's. Continue only after they answer. If they accept, note the accepted differences in the final message.

### 3b. Product texts from the site → check
`fetch_data.py` saves the text of every product page (description + features tab) in `<ws>/content/<ID>.md`. Read the file of each product before you write its texts. Take figures (grams of protein, servings, capsules, mg) and properties ("χωρίς ζάχαρη", "φυτική πρωτεΐνη") only from there. Keep the shop's facts and shorten the wording to the newsletter tone.

If a brief asks for a fact the page doesn't have, leave it out and tell the user. The page is the source, so the fix belongs on the site first.

Then run:
```bash
python3 check_content.py <ws>/spec.json
```
- **Exit 2:** a figure (e.g. "27g", "60 κάψουλες") in a product text isn't on that product's page. Fix the text from the content file. kg and gr count as the same quantity (2kg = 2000gr).
- **`claims_to_confirm_by_reading`:** these are texts without figures, which a script can't verify. Check each one against the content file yourself, and change or remove what isn't there.

### 4. Images
```bash
python3 prepare_images.py <ws>/spec.json
```
It downloads each product image from the feed and removes the white background into `assets/cut/<ID>.png`. When the feed photo is the same for several products (e.g. the flavours of one product), give each card `"photo": N`. It then uses the N-th photo from that product's own gallery on the site. On Immortal pages photo 2 shows the flavour. Look at the gallery photos before choosing N. It also downloads banners named by `url` in the spec. Some bundle images on the site include a "+" graphic. That is how the shop's photo looks, not a bug.

### 5. Render
```bash
node render.js <ws>/spec.json <ws>/products.json <ws>/out
```
It writes the layered PSD (editable text layers, one group per section, guides at the cuts), a preview JPG and lossless slices. Adjacent full-width pieces with the same link are merged, and thin spacing strips are folded into their neighbour.

### 6. Compress slices
```bash
python3 optimize_slices.py <ws>/out/<CODE>_raw
```
For every slice it tries progressive JPEG and reduced-palette PNG, and keeps the smallest file that stays above a quality bar (PSNR). Lossless PNG is the fallback.

**What it writes:**
- `<CODE>_slices/`: only the pieces to upload. Header, menu and footer already exist in the Omnisend template, so they are not exported.
- `<CODE>_links.csv`: order, file, link with UTM, alt text, size.
- `<CODE>_preview.html`: the email at 600px.
- `<CODE>_report.md`: the weight of every slice.

**Budget:** about 100 KB per slice and about 400 KB per newsletter. These are warnings, not errors. A tall photo hero can go a bit over. If the total goes over, suggest fewer products or a lighter hero.

### 7. Links
```bash
python3 check_links.py <ws>/out/<CODE>_links.csv
```
It opens every link and checks the UTM tags (source newsletter, medium email, campaign set, no chatgpt.com) and that no link lands on a 404.

### 8. Look at it before you report
Open `<CODE>_preview.jpg` and look at it. If it is very tall, reassemble the slices into two halves (Pillow) and look at those. Check for:
- text running out of its card,
- wrong or missing product photos,
- a price that doesn't match `data_check.md`,
- leftover placeholders.

Fix the spec and rerun steps 5–7. The scripts cannot judge the design. Only looking can.

## Final message to the user (Greek, short)
- **Where the files are:** the `out/` folder, with the PSD, slices, CSV, preview HTML and report.
- **Numbers:** how many slices to upload and the total KB.
- **Product data:** the table from `data_check.md` in short. Name any difference the user accepted.
- **Product texts:** say they come from the product pages, and name anything from the brief you left out because the page doesn't say it.
- **Open items:** placeholders, texts the client still has to send, prices valid "as of" the date and time of `data_check.md`.
- **Confirmation:** nothing was uploaded to Omnisend or changed in Merchant Center.

## Fonts
The original ProteinMax fonts are unknown. The closest free ones (Fira Sans, Fira Sans Extra Condensed, with Greek) are in `assets/fonts/`. The designer must install them before opening the PSD. Tell them so in the final message, and to press "Update" when Photoshop asks about text layers.

## Reference files
- `references/spec_format.md`: every block and field. Read it before writing a spec.
- `references/style_guide.md`: ProteinMax email style from the 78 real campaigns (structure, colors, tone, results). Read it when the brief is a new kind of email.
- `examples/nl01_paketa_immortal.json`: a complete working spec.
