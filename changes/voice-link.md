### Added
- `linkQuality`, `linkLoad`, `linkEase`, `linkTier` and `LINK_TIERS` in `signal-design/js`: the call link fold the call dock and the voice rows use, folding RTT, jitter, loss and delivery into 0 (Excellent) to 4 (Emergency) and traffic into 0 to 1. A vital that is not measured adds nothing, and `linkQuality` is `null` when none is.
