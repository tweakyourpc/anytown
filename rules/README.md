# World rules

Each line of values in `world-rules.sql` records one decision about the game.
The game reads a small copy made from this table. Edit the SQL and run
`npm run rules` with Node 22. Save the SQL and `src/world-rules.js` together.

To add a rule, copy a row and give it a new id. Pick a subject and a setting
from the table. Each pair gets one row. Use `never` with 0 to forbid something
and `always` with 1 to require it. Use `amount` for a share or a multiplier.
For example, in the moss range, 0.8 on a street of houses means about eight
live oaks in ten carry moss. A host weight of 0.2 cuts that chance to 16%.
The existing climate test sets the range.

Give one short reason. Use `owner` or a web link for the source. The basis
says whether the value was measured, came from a source, is a guess, or
was set by the owner. Run `npm run rules` to catch mistakes, then run
`node --test test/` to check the game.

A 1 in the last column marks a firm decision. Keep trees and moss off beach
and dune sand. Sea oats and dune grass may grow there. The two oaks and
bald cypress are heavy hosts. Palms and pines stay clear. Every prototype
or first version must show its stage on a visible sign. That row records
the decision for future work. A 0 marks a default we can tune.
