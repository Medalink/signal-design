### Changed
- The hover shimmer no longer dims the whole label on its first frame. The band now crosses text that keeps its color before and after it, so nothing jumps when a sweep starts or ends. One sweep takes 500ms (was 1s), and 700ms on links (was 1.4s); `--sd-sweep-duration` still overrides both. `data-sd-sweep="progress"` is unchanged: the text ahead of its band stays dimmed.
