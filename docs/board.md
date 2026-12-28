# The board

What we are building, what is next and who has it: https://github.com/orgs/getsideline360/projects/1 (private; ask the owner for access). The **Big Picture** tab shows the large goals, the **Board** tab every card.

| Column | Meaning | Who moves a card here |
| --- | --- | --- |
| Ideas | Maybe later | Anyone |
| Up next | Agreed, nobody has started | The owner |
| In progress | Someone is building it | The agent: `scripts/board start N` |
| In next build | Merged, waiting for a TestFlight build | `scripts/board check`, after the merge |
| Ready to try | In TestFlight, please test it | Whoever made the build: `scripts/board built` |
| Done | Tried, and it works | Whoever tried it drags it here |

If something is wrong when you try it, write a comment on the card and drag it back to **Up next**.

## For agents

1. **Before a brief:** run `scripts/board check`, then `scripts/board list`. Find the card for what was asked and run `scripts/board start N`. If someone else has it, stop and say so.
2. **No card fits?** Suggest a title and the three texts below, and wait for a yes. Then `scripts/board add`. A typo or one doc line needs no card.
3. **Brief and branch number:** the card's number plus 100 (card 12 is `112-short-name`), so two people never pick the same one. A card that needs several briefs adds a letter: `112a-`, `112b-`.
4. **Pull request:** a line of its own with `Card: #12`. Never "Closes #12": that closes the card before anyone has tried it.
5. **After a TestFlight build is out:** `scripts/board built`.
6. If the board can't be reached, say so and carry on with the work.

**Writing a card.** The reader may not be a developer. The title says what a person can do or will see ("Parents can upload a document"), not how it is built. Then: what changes, why it matters, how to try it. File names go in `--builder`. A redesign and a new feature are separate cards. Large work is one big goal with small cards inside (`--parent N`).

**Cards are public.** They are issues in a public repo. Nothing about business plans, prices, legal questions, security gaps, or real people. For those, tell the owner to add a private draft card on the board itself.

## Once per computer

`gh auth refresh -h github.com -s project`, then `scripts/board list` should show the cards.
