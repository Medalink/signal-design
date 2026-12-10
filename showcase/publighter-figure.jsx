import { useMemo, useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, HoverCard, Mark, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../src/react/index.js";
import { MapFigureSvg, scopeLineOf, subjectView } from "./publighter-citemap.jsx";
import { PreviewCard } from "./publighter-card.jsx";
import { fmt } from "./publighter-scope.jsx";
import { DEFAULT_SCOPE, SUBJECT, runLedger } from "./publighter-research-data.js";

export const AFTERWORD_ID = "sc-af-1";

const FIGURE_SCOPE = { ...DEFAULT_SCOPE, min: 5, top: 8 };
const NOTES = [
  "Tomas learned the trade in the old guild workshop on Pell Street, which closed the year the railway reached the valley.",
  "Marren, The Binder's Hand (1971), p. 112; the dating is hers.",
  "Counts from the author's own ledger; see the figure's data.",
];

function Footnote({ n }) {
  return (
    <sup>
      <HoverCard openDelay={70} closeDelay={100} label={`Footnote ${n}`} className="p-0!" content={<PreviewCard title={`Note ${n}`}><p className="m-0">{NOTES[n - 1]}</p></PreviewCard>}>
        <Mark kind="entity" className="relative after:absolute after:-inset-x-5 after:-inset-y-4 after:content-['']" aria-label={`Footnote ${n}`}>
          {n}
        </Mark>
      </HoverCard>
    </sup>
  );
}

function frozenRow(row) {
  const cut = Math.max(1, Math.round(row.total / 12));
  const depth = { ...row.depth };
  for (let n = 0; n < cut; n += 1) {
    const largest = Object.keys(depth).reduce((best, key) => (depth[key] > depth[best] ? key : best));
    depth[largest] -= 1;
  }
  return { ...row, total: row.total - cut, textCount: Math.max(1, row.textCount - 2), depth };
}

function Figure({ state, onRefresh }) {
  const [showData, setShowData] = useState(false);
  const result = useMemo(() => runLedger(FIGURE_SCOPE), []);
  const view = useMemo(() => subjectView("person", result), [result]);
  const rows = state.refreshed ? view.rows : view.rows.map(frozenRow);
  const date = state.refreshed ? "9 Dec 2026" : "3 Nov 2026";
  const held = state.refreshed ? result.textsInScope.length : result.textsInScope.length - 2;
  const shown = rows.reduce((sum, row) => sum + row.total, 0);
  const total = result.total - (state.refreshed ? 0 : result.shown - shown);
  return (
    <figure className="my-6 flex flex-col gap-3 bg-tone-1 p-4 indent-0! font-sans" aria-label="Figure 1">
      <div className="flex flex-wrap items-center gap-2">
        <Badge>Figure</Badge>
        <span className="text-sm text-fg-muted">
          Frozen {date} · {held} held texts
        </span>
        {!state.refreshed && <Badge tone="warning">2 texts added since</Badge>}
        <span className="ms-auto flex gap-2">
          <Button aria-pressed={showData} onClick={() => setShowData((now) => !now)}>
            Data
          </Button>
          <Button disabled={state.refreshed} onClick={() => (onRefresh(), toast("Refreshed from today's ledger. The figure keeps this version until you refresh again."))}>
            Refresh
          </Button>
        </span>
      </div>
      <div className="overflow-x-auto">
        <MapFigureSvg rows={rows} heldTexts={held} title={`Whom ${SUBJECT.name} cites`} scopeLine={scopeLineOf({ shown, total }, FIGURE_SCOPE, date)} id="chapter-figure" compact />
      </div>
      {showData && (
        <Table compact>
          <TableHead>
            <TableRow>
              <TableHeader>Person</TableHeader>
              <TableHeader numeric>Citations</TableHeader>
              <TableHeader numeric>Texts</TableHeader>
              <TableHeader>Years</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((row) => (
              <TableRow key={row.person.id}>
                <TableCell>{row.person.name}</TableCell>
                <TableCell numeric>{fmt(row.total)}</TableCell>
                <TableCell numeric>{row.textCount}</TableCell>
                <TableCell>
                  {row.first} to {row.last}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
      <figcaption className="text-sm text-fg-muted">Figure 1. Whom {SUBJECT.name} cites, by how heavily, since when, in how many of her texts and how deeply.</figcaption>
    </figure>
  );
}

export function AfterwordBody({ initialRefreshed = false }) {
  const [state, setState] = useState({ refreshed: initialRefreshed });
  return (
    <>
      <p>
        The trade wrote itself down slowly, and mostly by accident. A binder kept a ledger to know who owed what, and a century later the ledger was the only account of how the work was done.
        <Footnote n={1} />
      </p>
      <p>
        Edith Marren spent forty years reading those ledgers against the manuals that were supposed to explain them. She leaned on the old press manuals, and on the few people who had stood at a sewing frame, and she changed her mind about the dates once in print.
        <Footnote n={2} />
      </p>
      <Figure state={state} onRefresh={() => setState({ refreshed: true })} />
      <p>
        What the figure cannot show is how she reads. Her heaviest debts are to the oldest sources, and her most careful pages answer the youngest.
        <Footnote n={3} />
      </p>
      <hr />
      <ol className="text-sm text-fg-muted">
        {NOTES.map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ol>
    </>
  );
}
