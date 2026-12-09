### Added

- `sd-pixelbars`: columns of square pixels, with a y axis in pixels, an x
  axis, a hover guide and a readout slot. The app emits one `<i>` per unit of
  value and a stack can mix series pixel by pixel; a wide column emits a row
  of squares per unit so the bar fills its slot. The CSS owns the pitch, the
  axes and the guide.
- `sd-pie` with `mountPie(root, slices)`: a part-to-whole pie with rounded
  slices and even gaps, shaded by series slot so it follows `data-chart-theme`,
  with a linked legend that lifts each slice on hover.
- `sd-linkgraph` with `mountLinkGraph(root, data)`: a link map of one site's
  mentions, links and citations in rings per relationship, with search, type
  and ring filters, pan, zoom buttons and a details readout.
- `sd-assets`: a card of named rows with a price, a change and a seven-day
  sparkline in the same tone, for the quote list beside a portfolio: column
  heads, a name with its ticker, and a tone-colored change.
- `crm.html`, a CRM company record example: a sidebar of places and lists, a
  breadcrumb and the company with its connection and last email, underline
  tabs with counts over an activity timeline grouped by when, and the record
  details in a side panel.