# Publication privacy checks

This private release candidate starts from the final reviewed file tree with new Git history.
Original repositories, intermediate review histories, private core and research archive remain
private and are not ancestors of this repository. No private package, knowledge asset, research
script, raw conversation, request capture or local credential is included in the release tree.

Checks include Gitleaks 8.30.1 with default rules, all reachable Git objects, recursive decoding,
known local credential comparison without displaying values, exact private implementation/asset
hashes, private prose literal comparison and long private knowledge paragraph comparison.
A synthetic idempotency key in a backend unit fixture is a reviewed false positive, not an API
credential. The scanner rule is not disabled.

Legacy technical identifiers remain compatibility contracts. This review is scoped evidence,
not an absolute guarantee that no proprietary meaning can be inferred. The owner has accepted
the local manual chat test. Source behavior and frozen request references remain unchanged.

Keep this repository private until the owner authorizes publication. Do not merge private review
branches or commits into it. Future changes require the same checks. No merge or visibility change
is part of this preparation.
