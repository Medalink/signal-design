### Changed
- The elevation steps `--sd-shadow-1` to `-4` are two soft shadows and nothing else. The 1px top glint on ink and graphite and the 1px rim (around a card on paper, and around a floating layer in every theme) are gone, so a raised part is told apart by its tone step and a slight shadow.
- The edge shadows `--sd-edge-below`, `-above`, `-left` and `-right` are a soft 8px falloff with no 1px line.
- `--sd-shadow-control` is a slight 1px drop in every theme. It was a top glint on dark themes and a 1px ring on paper.
- On paper `--sd-card` is `--sd-tone-1`, one step darker than the white content box. It was white.

### Removed
- `--sd-glint`, `--sd-rim`, `--sd-rim-float` and `--sd-edge`.
