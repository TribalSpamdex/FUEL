# FUEL

V0.2.0 adds independent nutrition planning. Open **Nutrition phases & weight trends** from Plan.

- Plan fat-loss, maintenance or muscle-gain phases for 4–12 weeks. Changing phase does not change calorie or protein targets.
- Log optional weigh-ins and daily adherence, hunger and fatigue. Weekly averages show how many measurements they contain.
- Calorie suggestions require two weigh-ins in each of three completed weeks in the current phase, at least five followed-plan days in each of the last two weeks, and agreement between both weekly changes. High hunger/fatigue pauses suggestions. Current partial weeks and isolated readings cannot trigger changes.
- Suggestions are 100 kcal app policies, bounded by the existing 1,500–3,500 kcal planner range. Apply explicitly, then wait for two completed weeks after the change. The app never changes training or reads FORGE storage.
- Repeating meals and applying adjustments retain recipes and ingredients, favour existing protein-dense foods within bounds, and report protein shortfalls. Ingredient estimates are not measured intake. Shopping ticks reset when portions change.
- New records are included in existing schema-1 backups. Older backups still restore. New actions roll back in memory if storage fails.
- The offline shell includes nutrition.js. No paid service or server is required.

Source principles: user-supplied Renaissance Diet 2.0, chapters 9–11. The numeric evidence gates and portion algorithm are FUEL implementation policies, not claims about the current RP app or measured physiology.

Validation: `node tests/nutrition.test.cjs`. The FORGE repository includes `tests/rp-additions-browser.cjs`, which checks both apps together when sibling checkouts are available. Existing training data remains separate.

### V0.2.2 — local data and offline installation

FUEL checks that the open window still holds the latest saved version before writing. Failed saves restore the last saved state. A damaged local plan remains available to export, and invalid backups leave the current plan in place. The offline installer reads each asset as it arrives and activates only after the full release is available.

Run `node tests/nutrition.test.cjs` and `node tests/storage-browser.cjs`. The browser checks use Playwright and accept a Chromium executable in `FORGE_CHROME`. They cover conflicting windows, failed saves, backup recovery and offline reopening.
