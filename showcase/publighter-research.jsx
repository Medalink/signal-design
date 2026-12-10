import { useMemo, useState } from "react";
import {
  Button,
  Tab,
  TabList,
  TabPanel,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
  Tabs,
} from "../src/react/index.js";
import { ScreenFrame } from "./publighter-screens.jsx";
import { CitationMapTab } from "./publighter-citemap.jsx";
import { PeopleTab } from "./publighter-people.jsx";
import { ReadingTab } from "./publighter-reading.jsx";
import { LibraryTab } from "./publighter-library.jsx";
import { CitesBack, DepthBar, DepthKey, HarvestLine, LeftOutLine, LeftOutSheet, LedgerSheet, ScopeBar, fmt, plural } from "./publighter-scope.jsx";
import { LIBRARY_COUNTS } from "./publighter-research-extra.js";
import { DEFAULT_SCOPE, DEPTHS, SUBJECT, TEXTS, runLedger } from "./publighter-research-data.js";

const TABS = [
  ["library", "Library"],
  ["citations", "Citations"],
  ["map", "Citation map"],
  ["people", "People and holdings"],
  ["reading", "Reading check"],
];

function CitationsTab({ result, scope, onScope, harvest, onHarvest, onOpenReason }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="flex flex-col gap-6">
      <ScopeBar scope={scope} onScope={onScope} />
      <LeftOutLine result={result} onOpen={(key) => onOpenReason(key)} />
      <HarvestLine harvest={harvest} onHarvest={onHarvest} />
      <div className="flex flex-col gap-3">
        <DepthKey />
        <Table hover>
          <TableHead>
            <TableRow>
              <TableHeader>Cited person</TableHeader>
              <TableHeader numeric>Citations</TableHeader>
              <TableHeader numeric>Texts</TableHeader>
              <TableHeader>Since</TableHeader>
              <TableHeader>Depth</TableHeader>
              <TableHeader>Cites back</TableHeader>
              <TableHeader>
                <span className="sd-sr-only">Open</span>
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {result.rows.map((row) => (
              <TableRow key={row.person.id}>
                <TableCell>
                  <span className="flex flex-col">
                    <span className="text-base font-medium">{row.person.name}</span>
                    <span className="text-sm text-fg-subtle">{row.person.years}</span>
                  </span>
                </TableCell>
                <TableCell numeric>{fmt(row.total)}</TableCell>
                <TableCell numeric>
                  {row.textCount} of {result.textsInScope.length}
                </TableCell>
                <TableCell>
                  {row.first} to {row.last}
                </TableCell>
                <TableCell>
                  <DepthBar depth={row.depth} label={`${row.person.name}: ${DEPTHS.map(([key, label]) => `${label} ${row.depth[key]}`).join(", ")}`} />
                </TableCell>
                <TableCell>
                  <CitesBack person={row.person} />
                </TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => setOpen(row)}>
                    Open ledger
                  </Button>
                </TableCell>
              </TableRow>
            ))}
            {result.rows.length === 0 && (
              <TableRow>
                <TableCell colSpan={7}>Nothing in this scope. Widen the filters above.</TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>
      <LedgerSheet row={open} onClose={() => setOpen(null)} />
    </div>
  );
}

export function ResearchScreen({ leading, params }) {
  const [tab, setTab] = useState(params.get("tab") ?? "citations");
  const [scope, setScope] = useState(DEFAULT_SCOPE);
  const [nameMode, setNameMode] = useState(params.get("names") ?? "strict");
  const [harvest, setHarvest] = useState({ state: params.get("harvest") === "stopped" ? "stopped" : "running", auto: true });
  const [reason, setReason] = useState(null);
  const result = useMemo(() => runLedger(scope, nameMode), [scope, nameMode]);
  const shared = { scope, onScope: setScope, harvest, onHarvest: setHarvest, result, onOpenReason: (key, school = false) => setReason({ key, school }), nameMode, onNameMode: setNameMode, params };
  return (
    <ScreenFrame leading={leading} wide title="Research" summary={`${SUBJECT.name} · ${plural(TEXTS.length, "text")} held · ${plural(LIBRARY_COUNTS.people, "person", "people")} in the library`}>
      <Tabs value={tab} onValueChange={setTab} className="flex flex-col gap-6">
        <TabList label="Research views">
          {TABS.map(([id, label]) => (
            <Tab key={id} value={id}>
              {label}
            </Tab>
          ))}
        </TabList>
        <TabPanel value="library">{tab === "library" && <LibraryTab params={params} />}</TabPanel>
        <TabPanel value="citations">{tab === "citations" && <CitationsTab {...shared} />}</TabPanel>
        <TabPanel value="map">{tab === "map" && <CitationMapTab {...shared} />}</TabPanel>
        <TabPanel value="people">{tab === "people" && <PeopleTab {...shared} />}</TabPanel>
        <TabPanel value="reading">{tab === "reading" && <ReadingTab params={params} />}</TabPanel>
      </Tabs>
      <LeftOutSheet target={reason} scope={scope} result={result} onClose={() => setReason(null)} />
    </ScreenFrame>
  );
}
