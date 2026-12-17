# proteinmax_nsl_creator

Skill for Claude Code and Codex. It makes proteinmax.gr newsletters for Omnisend in the ProteinMax look:
- editable PSD,
- light slices ready to upload,
- CSV with links, alt text and UTM,
- 600px preview.

Prices and stock are checked in Merchant Center → feed → site. Product texts come only from each product's page on the site.

## Installation

Quickest way, with git:
```bash
git clone https://github.com/gbikis-omn/proteinmax-nsl-creator-skill ~/.agents/skills/proteinmax_nsl_creator   # Codex
git clone https://github.com/gbikis-omn/proteinmax-nsl-creator-skill ~/.claude/skills/proteinmax_nsl_creator   # Claude Code
```
Then go to step 2. Or by hand:

1. Put the `proteinmax_nsl_creator` folder in:
   - **Claude Code:** `~/.claude/skills/proteinmax_nsl_creator/`
   - **Codex:** `~/.agents/skills/proteinmax_nsl_creator/`
2. Run once:
   ```bash
   bash ~/.agents/skills/proteinmax_nsl_creator/scripts/setup.sh    # Codex
   bash ~/.claude/skills/proteinmax_nsl_creator/scripts/setup.sh    # Claude Code
   ```
   It needs Node.js 18+ and Python 3.9+, and installs ag-psd, canvas, Pillow and numpy.
3. Log in to Omnicliq's Merchant Center MCP server (mc-mcp):
   - **Codex:** `codex mcp login mc-mcp`
   - **Claude Code:** `/mcp`

   Without it, the skill works only if you explicitly agree that Merchant Center is not checked.

## Usage

- **Claude Code:** `/proteinmax_nsl_creator`, or simply "φτιάξε newsletter για το proteinmax με θέμα ...".
- **Codex:** "use the proteinmax_nsl_creator skill" (tested this way), or the same request in plain words.

Give it the theme, the products (codes or names) and the client's brief. It produces everything in a `proteinmax_nsl_<date>_<slug>/out/` folder. Nothing is uploaded to Omnisend.

## Fonts

The PSDs use Fira Sans and Fira Sans Extra Condensed (`assets/fonts/`, free with Greek). The designer must install them before opening the PSD.

## Do not share

- The feed URL. It contains the shop's password, which is why it isn't stored in the skill: it is read from Merchant Center every time.
- Workspace folders. They contain client data.
