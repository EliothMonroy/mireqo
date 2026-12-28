# Plan: See all starts with the events already shown

**Problem.** "See all" on a Discover section discards the events the section shows, and the person waits for the network behind placeholders.

**Goal.** The list shows those events at once. The request, its size and everything after it stay the same.

**Before building,** answer with evidence: what a person sees after the native transition; whether the known events are always the list's first ones; what shows below them without a jump; and how it behaves with load-ahead (#44), failures, lost answers (#40), offline, reconnecting (#42), pull to refresh, an immediate filter, and back and again.

**Constraints.** The framework's placeholder data, no new endpoint or dependency. The footer must not say that the list has ended, and no count is invented.

**Verification.** Tests first, counting requests and drawn cards. Real screens before and after, interleaved, at 20, 100 and 400 ms.

Specs: feature-spec "Loading State", "Offline State"; ui-spec 58, 59, 62.
