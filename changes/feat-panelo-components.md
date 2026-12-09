### Added

- `sd-pixelbars`: columns of square pixels, one stack per series, with a y
  axis in pixels, an x axis, a hover guide and a readout slot. The app emits
  one `<i>` per unit of value; the CSS owns the pitch, the axes and the guide.
- `sd-pie` with `mountPie(root, slices)`: a part-to-whole pie with rounded
  slices and even gaps, shaded by series slot so it follows `data-chart-theme`,
  with a linked legend that lifts each slice on hover.
- `sd-linkgraph` with `mountLinkGraph(root, data)`: a link map of one site's
  mentions, links and citations in rings per relationship, with search, type
  and ring filters, pan, zoom buttons and a details readout.
- `sd-assets`: a card of named rows with a price and a change, for the quote
  list beside a portfolio: column heads, a name with its ticker, and a
  tone-colored change.