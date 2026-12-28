# One card per save decisions

- **No memoized cards.** Saving does not draw the screens around the cards: they subscribe only to the error text. With the narrow subscription alone each save already draws the minimum, so `memo` and stable callbacks could not lower the count. Constraint 7 applies.
- **The subscription is `useSavedEvent` in `saved-context.tsx`,** next to `useSaved` and `useSavedProblem`. The check for a missing provider, which it would have repeated a third time, is now one private function.
- **`useSaved` stays** for the Saved screen and Event Details.
