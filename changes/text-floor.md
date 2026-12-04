### Added
- The `type` rule of `signal-design check` has a size floor. It fails any text under 12px, and a nav link, sidebar link, rail item, tab, breadcrumb, menu item, button, field or field label under 14px. A key hint, badge, count or avatar inside one keeps the 12px floor, and text inside a `role="img"` picture is not checked.

### Changed
- `sd-message-ref`, `sd-thread-chip`, `sd-roster-more`, `sd-feed-jump` and `sd-message-edit-hint` are 14px (were 13px), and `sd-voice-speed` is 14px (was 12px).
- With `data-phone-nav="bottom"`, a rail item's label in the phone tab bar is 14px (was 11px).
- The unit in `sd-stat-value small`, and `sub` and `sup`, are never under 12px.
