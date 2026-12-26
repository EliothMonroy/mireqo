# Decisions

- No new dependency: `@expo/fingerprint` comes with Expo and is resolved through it.
- The provider returns no key for Release builds, because they contain JavaScript that the fingerprint leaves out.
- The user asked for one pull request for each saving. All of them would add the first line of `changelog.md` and conflict after every merge, so the entry is left out here and added once after merging.
