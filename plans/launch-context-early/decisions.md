# Launch context early decisions

- **An early context serves only the attempt at the areas it was asked with.** The areas query drops it before each new attempt. The first version dropped it in the effect's cleanup, which does not run when the areas are asked for again before React has shown the failure; review found that an hours-old context could then be used. Now both rules are in the areas query and do not depend on rendering.
- **It is also dropped when the areas took over 30 seconds.** A request ends within 30 seconds while the app is open, so a longer one means that the app was away, perhaps overnight. The check runs before the answer is used, so no section is asked for with the old context.
- **One rule by age alone was not enough.** After a failed attempt it would reuse a context up to 30 seconds old, which the API refuses if the areas failed because it was restarting. The time of the answer would also miss one that was sent before the phone slept and read after it woke up.
- **An early failure is not shown.** If the areas then confirm the area, the context is asked for again.

## Extra requests

A normal launch sends none. When something goes wrong, compared with before:

| Case                                           | Extra requests                                                                                                          |
| ---------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| An attempt at the areas fails                  | One for each failed attempt: its early context                                                                          |
| Only the early context fails                   | One: it is asked for again after the areas                                                                              |
| The app was away for over 30 seconds meanwhile | One: the early context is replaced                                                                                      |
| The stored area is no longer offered           | One (a 404) for each attempt at the areas, so two after a failed one; again at each launch until another area is chosen |
