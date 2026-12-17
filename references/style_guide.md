# ProteinMax Omnisend newsletters: style guide

Design and copy patterns from the 78 ProteinMax Omnisend campaigns (Nov 2024 to Nov 2026), read on 24/11/2026. Campaign results are left out on purpose: this file travels with the skill.

Nothing was changed or sent in Omnisend.

## How they are built
- One base template, title "Black Friday SALES", copied from the previous campaign each time (77/78). Width 600px.
- Almost everything is **images designed outside Omnisend** (Photoshop/Figma type work) and uploaded as slices. Text blocks in Omnisend are used only in the footer.
- Omnisend native blocks used: image, product (product picker from the store feed, 2 columns 276px), button, social, text (footer).

## Fixed skeleton (every campaign since 2026)
1. **Header image** 600x113-118: red bar #D70707 with "✈ ΔΩΡΕΑΝ ΜΕΤΑΦΟΡΙΚΑ ΓΙΑ ΟΛΗ ΤΗΝ ΕΛΛΑΔΑ" (white, bold+regular) + PM PROTEINMAX logo centred on white. Link: homepage.
2. **Nav**: 4 image buttons 150x42-46: ΠΡΩΤΕΙΝΕΣ, ΚΡΕΑΤΙΝΕΣ, ΠΑΚΕΤΑ (black #000 bg, white text), ΠΡΟΣΦΟΡΕΣ (red #D70707 bg). Links /proteini/, /kreatini/, /paketa-el/, /prosfores-el/.
3. **Hero**: one tall image 600x800-1300 with all the copy baked in, or several stacked slices each with its own link.
4. Optional **product grid**: Omnisend product blocks, 2 per row. Title bold small, price Quicksand 30px bold (white on black / dark on white), old price Quicksand 26px red line-through, button "ΑΓΟΡΑ" red #D70707, radius 8px, white bold.
5. Optional closing CTA image (brand logo + "ΒΡΕΣ ΤΑ ΟΛΑ" red button).
6. **Footer**: PM logo 180x108 → 3 trust badges (195x60 each): "Το Νο1 eshop συμπληρωμάτων διατροφής", "98% των πελατών θα αγόραζε ξανά", "Δωρεάν μεταφορικά σε όλη την Ελλάδα" → thin line → "Ακολουθήστε μας!" (Open Sans 18 bold) → square social icons #262626 (Facebook /Proteinmax.gr, Instagram /proteinmax.gr, YouTube /@proteinmaxgr) → legal text Open Sans 11-12px #262626: ©Proteinmax.gr, www.proteinmax.gr, Τηλέφωνο 2311 243 884, info@proteinmax.gr → unsubscribe line.

## Visual style
- Palette: **red #D70707**, **black #000000 / #262626**, **white**. Brand-specific: Immortal = red/white/grey 3D renders; Dorian Yates = black + gold (#C9A55C-ish) with B/W athlete photo; Black Friday = black bg, neon red, podium with products.
- Hero layout pattern: huge headline top (heavy condensed italic sport display font, red + black, often all caps), product 3D packshot centre, price burst (black "ΑΠΟ 200€" strike + red slanted "ΤΩΡΑ 134,90€"), 2x2 icon grid of benefits (red line icons in circles, e.g. "27g ΠΡΩΤΕΪΝΗΣ ΑΝΑ ΜΕΡΙΔΑ", "ZERO SUGAR"), red slanted CTA bar with arrow "ΑΠΟΚΤΗΣΕ ΤΟ BUNDLE →".
- Slanted/skewed parallelogram shapes everywhere (labels, CTAs, price tags).
- Fonts inside images: headline = heavy condensed italic display; body = thin rounded geometric sans (looks like Quicksand, the same font used for product prices in Omnisend). The exact font files are not visible in Omnisend (they are inside the images); this is a visual identification, not confirmed.
- Omnisend template fonts: Open Sans (footer/text), Raleway (some text), Quicksand (prices), Arial (defaults). Link colour #D70707.

## Copy & tone
- Greek, 2nd person singular (εσύ), short and punchy, mixes English taglines ("Better than ever", "Snack smarter. Enjoy more.", "PROS & CONS", "NEW & IMPROVED").
- Subject: emoji first + hook (😱 🚨 🥇 💪🏻 🖤 ☕ 🐟 💥), often price or offer in it ("2× Immortal ISO Whey Zero ΜΟΝΟ 134,90€ 😱"). Preheader: one line ("New & Improved ISO Whey Zero!").
- Content mix: offers (BF, -10% brand weeks, 2+1, gift over 150€), new arrivals/back in stock ("👀 Το περίμενες; Επέστρεψε!"), and education listicles ("4 πράγματα πριν αγοράσεις", "Μύθοι και αλήθειες", "Proteinmax Tip:" grey box with bulb icon).
- From name: "PM | Proteinmax" (49) or "PM | Protein Max" (29), from info@proteinmax.gr.
- Campaign name: YYYY.MM_NSL_N-DD.MM (N = number in month). Booster = resend to non-openers 1-2 days later with new subject.

## Links
- All to www.proteinmax.gr. Multi-product links use CS-Cart search `index.php?dispatch=products.search&search_performed=Y&pid=ID1%2CID2`; filters via `?features_hash=...`; blog posts under /blog/.
- UTM: utm_medium=email, utm_campaign=NoN_DD.MM (e.g. No3_17.11). **utm_source=chatgpt.com** on 213 of 360 image links since Sep 2026 (copy-paste leftover; GA4 will report this email traffic as source chatgpt.com). Header/footer logo use utm_source=automation&utm_campaign=generic; older campaigns utm_source=newsletter.

## Sending
- All contacts (~43k), almost always 17:00 Athens (54/74 at 14:00 UTC), 2-3 per week.

## Hygiene issues seen
- 282/360 images since Sep have empty alt text; 63 images without link.
- Two different footer unsubscribe texts in use; typo "π ροσθήκη".
- From name inconsistent (Proteinmax vs Protein Max).

---
## More observations (all 78 campaigns checked visually)
The 4 drafts (Test 08/04, NSL_6-24.10, NSL_8-25.10, NSL_5-23.11) cannot render in the click map (never sent); their structure is only known from the template JSON.

### Design eras (the "fixed skeleton" above is true from 12/05/2026 on)
1. Nov 2024: white body, PM logo on top, text nav with underline, black button "ΔΕΣ ΤΙΣ ΠΡΟΣΦΟΡΕΣ", red buttons, dark footer "Βρες μας στα social". Sent to segment "Not Purchase L14D".
2. Nov 2025 to Apr 2026: black body, free-shipping bar (white in 11/2025, red from 04/2026), black/red nav, countdown 00:00:00:00 (CleverTimer), brand logo strip, category tiles or red/white slanted category bars, 3 icons footer (ΔΩΡΕΑΝ ΜΕΤΑΦΟΡΙΚΑ / ΕΩΣ ΚΑΙ -60% / ΚΑΛΕΣΕ ΜΑΣ 2311243884 6948274687), "Βρες μας στα social:" in red.
3. From 12/05/2026: white body + new footer (PM logo, 3 trust badges, "Ακολουθήστε μας!", legal text). BF 2026 (06/11, 08-09/11) returned to black body but kept the new footer.
4. From 17/11/2026: footer legal links in Greek ("Αλλαγή προτιμήσεων | Όροι χρήσης", "Απεγγραφή") instead of "unsubscribe".

### Content types seen (May to Nov 2026)
- Education / blog teaser: big question headline ("Κολλαγόνο: ποιο χρειάζεσαι;", "Πρωτεΐνη με νερό ή γάλα;", "Η καφεΐνη δεν είναι ίδια για όλους"), numbered 01/02/03 blocks in red italic, myth vs truth (red X / green check), "Proteinmax Tip" grey box, red slanted bar "ΔΙΑΒΑΣΕ ΤΟ FULL BLOG »»»", sometimes 2-4 product cards.
- Brand sale / Weekly Sale -10%: brand-colored hero (NXT blue, Zoomad green jungle, DY black-gold, Immortal red-white, Chemp green), product grid with old price strike + new price, red bar "ΑΝΑΚΑΛΥΨΕ ΟΛΑ ΤΑ ΠΡΟΪΟΝΤΑ [BRAND] ΣΤΟ PROTEINMAX.GR" with cart icon, countdown circles or "Η ΠΡΟΣΦΟΡΑ ΛΗΓΕΙ ΣΥΝΤΟΜΑ" black bar.
- Back in stock: same template every time (product on black PM podium, "ΕΠΙΣΤΡΕΦΕΙ / ΞΑΝΑ ΔΙΑΘΕΣΙΜΟ / ΜΗΝ ΤΟ ΧΑΣΕΙΣ" stickers, "Μην το χάσεις!", red button "ΒΡΕΣ ΤΟ ΤΩΡΑ »"), flavor stripes when relevant.
- New arrivals / new brand (Fuel Up, Inlead, DY, Myoblox/Raw): "ΝΕΑ ΣΕΙΡΑ", "Made in USA/Germany" seal, why-buy checklist, product grid.
- Seasonal / lifestyle: Summer Essentials, Back to Routine, Gym Bag, Rest Days, HIIT; lifestyle photo hero (athlete, beach, gym).
- Offers with gift: "ΔΩΡΟ BCAA Rush Zero με αγορά 120€+", "2 Blood & Guts +1 ΔΩΡΟ", DY gift over 150€.
- Store announcements: price-increase letter (14/05, text-heavy "Αγαπητοί πελάτες"), Fitness Awards winners (12/05), event (Hercules Classic 18/05).

### Extra issues found in the visual pass
- 01/12/2025 shows empty product cards ("Product name €0.00") in the click map render; may be how dynamic product blocks render later, not proven broken at send.
- Name/date mismatches: "2026.12_15.04" sent 15/04; "NSL_1-12.10" sent 15/10; "NSL_5-14.09" sent after "NSL_6-13.09".
- 31/07 sent twice the same HIIT email (original + copy, same day).
