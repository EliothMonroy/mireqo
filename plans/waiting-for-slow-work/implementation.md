# Implementation

- `implement_new_feature.md`: new section "Waiting for slow work".

After testing, the first rule was limited to work that does not change the files being checked, and the time limit now leaves room for a busy machine.

The effect depends on agents following the rules, so it is an estimate from past sessions and was not measured.

## After review

- The third rule asks to report a hang with the result, as the review suggested.
- Rebased onto `8a64632`. The compute budget merged there says when to start heavy work on a busy machine; this section says how to wait for it once started.
