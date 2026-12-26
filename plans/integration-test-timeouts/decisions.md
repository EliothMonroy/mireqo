# Decisions

The user authorized pull requests for all wins found. No product behavior changes.

| ID  | Decision                                 | Reason                                          |
| --- | ---------------------------------------- | ----------------------------------------------- |
| D01 | 60 seconds per statement in tests        | Longer than any stall seen, and still finite    |
| D02 | Assert the default limits in a unit test | Keeps the API's limit from changing by accident |
