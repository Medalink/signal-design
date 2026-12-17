### Added

- Set `data-fill` on Atlas to fit a height-constrained parent and scroll the reading panel independently. Short explorers scroll internally so the drawing stays usable.

- Atlas follows right-to-left interfaces and keeps passage direction independent through `dir` on a section or the spec. Status messages follow the interface, while canvas labels place punctuation according to their own text direction.

- Listen for `sd:atlas-settle` or React `onSettle`, or await `whenSettled()` for a completed drawing including visible text. Drawing failures reject pending waits.

- Translate Atlas controls, accessible names, announcements and diagrams with `strings` and format numbers with `locale`. The `atlasStrings` export lists the English defaults. Change language in place with `setLanguage({ strings, locale })` or React props. The selection, camera, filters and loaded text stay in place.

### Fixed

- Pending text reads release the previous explorer and its canvases on destruction or replacement of the corpus.

- Embedded Atlas controls leave space at the edges for keyboard focus outlines and letters that extend beyond their labels.

- In short embedded explorers, the legend, groups and selected passage scroll with the explorer.

- A call to `whenSettled()` during Reader scrolling waits for the new position to draw.

- Atlas keeps the search label and result count on one line so typing leaves the drawing in place. Long counts end in an ellipsis. Hover or listen to the status for the full count.

- Atlas settle times include the wait for lazy passages that match the current search.

- Reader, Wall and Heat wait only for passage bodies in view. Headings and spacing alone no longer hold up a drawing.

- Atlas retries failed passage reads on a later visit or search without repeatedly requesting visible text. A resolver that throws follows the same retry rules as a rejected promise.

- A blank or whitespace-only search leaves the drawing unchanged and clears the result count.

- The reader shows up to three rows of marks for the strongest links. Its full link count opens the ranked passage list.

- Atlas keeps screen reader labels inside the scrolling reading panel so they cannot add blank space below the explorer.
