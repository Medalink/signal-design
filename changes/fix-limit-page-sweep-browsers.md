### Fixed
- `signal-design check` waits for a slot in the machine's build queue when `fleet` is on the PATH and no `fleet slot` above it holds one; elsewhere it runs as before. `SIGNAL_DESIGN_IN_SLOT=1` runs it without the queue.
