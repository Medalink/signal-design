import { useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, DialogBody, DialogFooter, DialogHeader, Icon, Segment, SegmentedControl, Sheet, Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../src/react/index.js";
import { fmt, plural } from "./publighter-scope.jsx";
import { LIBRARY_COUNTS, NAME_PAIRS, PROFILE, PROPOSALS } from "./publighter-research-extra.js";
import { OTHER_TEXTS } from "./publighter-research-data.js";

const KIND_LABEL = { merge: "Merge", split: "Split", group: "Group editions", canonical: "Canonical edition" };

function Counts({ counts, base }) {
  const rows = [
    ["People", counts.people, base.people],
    ["Works", counts.works, base.works],
    ["Citation events", counts.events, base.events],
  ];
  return (
    <div className="sd-grid" style={{ "--min": "12rem" }} aria-label="Library counts">
      {rows.map(([label, value, was]) => (
        <div key={label} className="sd-stat-box">
          <span className="sd-stat-label">{label}</span>
          <span className="sd-stat-value">{fmt(value)}</span>
          <span className="sd-stat-sub">{value === was ? "unchanged" : `was ${fmt(was)}`}</span>
        </div>
      ))}
    </div>
  );
}

function NameCheck({ mode, onMode }) {
  const dropped = mode === "strict" ? OTHER_TEXTS.length : 0;
  return (
    <section className="flex flex-col gap-4" aria-label="Name check">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">Name check</h2>
        <SegmentedControl label="Name check mode" inline value={mode} onValueChange={onMode} className="ms-auto">
          <Segment value="strict">Strict</Segment>
          <Segment value="loose">Loose</Segment>
        </SegmentedControl>
      </div>
      <p className="m-0 text-base" role="status">
        {mode === "strict"
          ? `Strict mode kept ${NAME_PAIRS.filter((pair) => pair.strict === "apart").length} pairs apart and dropped ${plural(dropped, "text")} from the Marren citations, 17 citations in all.`
          : "Loose mode joined every pair that shares a surname and initials. The two Elena Marren texts now count under Edith Marren."}
      </p>
      <Table>
        <TableHead>
          <TableRow>
            <TableHeader>Names</TableHeader>
            <TableHeader>Surname and initials</TableHeader>
            <TableHeader>Given names</TableHeader>
            <TableHeader>One more signal</TableHeader>
            <TableHeader>Result</TableHeader>
          </TableRow>
        </TableHead>
        <TableBody>
          {NAME_PAIRS.map((pair) => (
            <TableRow key={pair.id}>
              <TableCell>
                {pair.left} and {pair.right}
              </TableCell>
              <TableCell>Agree</TableCell>
              <TableCell>{pair.given === "conflict" ? "Conflict" : "No conflict"}</TableCell>
              <TableCell>{pair.signal === "none" ? "None" : pair.signal}</TableCell>
              <TableCell>
                <Badge tone={pair[mode] === "same" ? "success" : undefined}>{pair[mode] === "same" ? "Same person" : "Kept apart"}</Badge>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </section>
  );
}

function Proposal({ proposal, accepted, onAccept, onUndo, onDecline, declined }) {
  return (
    <li className="flex flex-col gap-3 bg-tone-1 p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 flex-col gap-1">
          <span className="text-base font-semibold">{proposal.title}</span>
          <span className="text-base text-fg-muted">{proposal.reason}</span>
        </div>
        <Badge tone={accepted ? "success" : declined ? undefined : "pending"}>{accepted ? "Accepted" : declined ? "Declined" : KIND_LABEL[proposal.kind]}</Badge>
      </div>
      <ul className="m-0 flex list-none flex-col gap-1 p-0 text-base">
        {proposal.detail.map(([name, what, when]) => (
          <li key={name} className="flex flex-wrap items-baseline gap-x-3">
            <span className="font-medium">{name}</span>
            <span className="text-fg-muted">{what}</span>
            <span className="text-sm text-fg-subtle">{when}</span>
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap items-center gap-2">
        {accepted ? (
          <Button size="sm" onClick={onUndo}>
            <Icon name="undo" />
            Undo
          </Button>
        ) : (
          <>
            <Button size="sm" disabled={declined} onClick={onAccept}>
              Accept
            </Button>
            <Button size="sm" variant="ghost" onClick={onDecline}>
              {declined ? "Reconsider" : "Decline"}
            </Button>
          </>
        )}
        <span className="text-sm text-fg-subtle">{proposal.moves > 0 ? `Moves ${plural(proposal.moves, "citation event")}` : "Moves no events"}</span>
      </div>
    </li>
  );
}

function Holdings({ nameMode, onNameMode }) {
  const [log, setLog] = useState([]);
  const [declined, setDeclined] = useState([]);
  const counts = log.reduce(
    (now, id) => {
      const delta = PROPOSALS.find((item) => item.id === id).delta;
      return { people: now.people + delta.people, works: now.works + delta.works, events: now.events + delta.events };
    },
    { ...LIBRARY_COUNTS },
  );
  const undoLast = () => {
    setLog((now) => now.slice(0, -1));
    toast("Undone. Every count is back where it was.");
  };
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4" aria-label="Proposals and counts">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">Proposals</h2>
          <Button size="sm" disabled={log.length === 0} onClick={undoLast}>
            <Icon name="undo" />
            Undo last change
          </Button>
        </div>
        <Counts counts={counts} base={LIBRARY_COUNTS} />
        <ul className="m-0 flex list-none flex-col gap-4 p-0" aria-label="Proposals">
          {PROPOSALS.map((proposal) => (
            <Proposal
              key={proposal.id}
              proposal={proposal}
              accepted={log.includes(proposal.id)}
              declined={declined.includes(proposal.id)}
              onAccept={() => (setLog((now) => [...now, proposal.id]), toast(`Accepted: ${proposal.title}`))}
              onUndo={() => (setLog((now) => now.filter((id) => id !== proposal.id)), toast("Undone. Every count is back where it was."))}
              onDecline={() => setDeclined((now) => (now.includes(proposal.id) ? now.filter((id) => id !== proposal.id) : [...now, proposal.id]))}
            />
          ))}
        </ul>
      </section>
      <NameCheck mode={nameMode} onMode={onNameMode} />
    </div>
  );
}

function Passage({ year, text, quote }) {
  return (
    <figure className="m-0 flex min-w-0 flex-col gap-2 bg-tone-1 p-4">
      <figcaption className="flex items-baseline justify-between gap-2 text-sm text-fg-subtle">
        <span className="text-base font-semibold text-fg">{year}</span>
        <span>{text}</span>
      </figcaption>
      <blockquote className="m-0 text-base">“{quote}”</blockquote>
    </figure>
  );
}

function Profile({ job, onJob }) {
  const [accepted, setAccepted] = useState([]);
  const accept = (id, label) => {
    setAccepted((now) => [...now, id]);
    toast(label);
  };
  const [reading, setReading] = useState(null);
  const running = job.state === "running";
  return (
    <div className="flex flex-col gap-8">
      <Sheet open={Boolean(reading)} onOpenChange={(open) => !open && setReading(null)}>
        <DialogHeader>{reading ? `${reading.verb} ${reading.person}` : "Passages"}</DialogHeader>
        <DialogBody className="flex flex-col gap-4">
          {reading && (
            <>
              <p className="m-0 text-base text-fg-muted">
                {plural(reading.count, "passage")}. Showing {reading.passages.length} of {reading.count}.
              </p>
              <ul className="m-0 flex list-none flex-col gap-4 p-0">
                {reading.passages.map((item) => (
                  <li key={item.text} className="flex flex-col gap-1">
                    <span className="text-base font-medium">{item.text}</span>
                    <blockquote className="m-0 text-base">“{item.quote}”</blockquote>
                  </li>
                ))}
              </ul>
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => setReading(null)}>Close</Button>
        </DialogFooter>
      </Sheet>
      <section className="flex flex-col gap-3" aria-label="Names and roles">
        <div className="flex flex-wrap items-baseline gap-3">
          <h2 className="m-0 text-[1.375rem] font-semibold tracking-(--tracking-tight)">{PROFILE.name}</h2>
          <span className="text-base text-fg-subtle">{PROFILE.years}</span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium text-fg-muted">Also written as</span>
          {PROFILE.variants.map((variant) => (
            <Badge key={variant}>{variant}</Badge>
          ))}
        </div>
        <div className="sd-grid" style={{ "--min": "9rem" }}>
          {PROFILE.roles.map(([role, count]) => (
            <div key={role} className="sd-stat-box">
              <span className="sd-stat-label">{role}</span>
              <span className="sd-stat-value">{count}</span>
              <span className="sd-stat-sub">{count === 1 ? "text" : "texts"}</span>
            </div>
          ))}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Co-authors and holdings">
        <h3 className="m-0 text-base font-semibold">Co-authors</h3>
        <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0 text-base">
          {PROFILE.coauthors.map(([name, count]) => (
            <li key={name}>
              {name} <span className="text-fg-subtle">{count === 1 ? "1 text" : `${count} texts`}</span>
            </li>
          ))}
        </ul>
        <div className="flex flex-wrap items-baseline justify-between gap-2 pt-2">
          <h3 className="m-0 text-base font-semibold">Holdings</h3>
          <span className="text-sm text-fg-subtle">{PROFILE.holdingTotals}</span>
        </div>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Work</TableHeader>
              <TableHeader>Kind</TableHeader>
              <TableHeader numeric>Year</TableHeader>
              <TableHeader>Editions held</TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {PROFILE.holdings.map(([title, kind, year, editions]) => (
              <TableRow key={title}>
                <TableCell>{title}</TableCell>
                <TableCell>{kind.charAt(0).toUpperCase() + kind.slice(1)}</TableCell>
                <TableCell numeric>{year}</TableCell>
                <TableCell>{editions}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="flex flex-col gap-4" aria-label="Profile job">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3 bg-tone-1 px-4 py-3" role="status">
          <div className="flex min-w-0 flex-1 flex-col">
            <span className="text-base font-medium">Profile job: {running ? "reading" : "stopped"}</span>
            <span className="text-sm text-fg-subtle">
              Estimate {PROFILE.job.estimate} · spent {PROFILE.job.spent} · cap {PROFILE.job.cap} · re-reads only the {PROFILE.job.texts} texts added since the last run
            </span>
          </div>
          {running ? (
            <Button size="sm" tone="danger" onClick={() => onJob({ state: "stopped" })}>
              <Icon name="pause" />
              Stop
            </Button>
          ) : (
            <Button size="sm" onClick={() => onJob({ state: "running" })}>
              Resume
            </Button>
          )}
        </div>
      </section>

      <section className="flex flex-col gap-3" aria-label="Defined terms">
        <h3 className="m-0 text-base font-semibold">Terms the person defines</h3>
        <ul className="m-0 flex list-none flex-col gap-4 p-0">
          {PROFILE.terms.map((item) => (
            <li key={item.term} className="flex flex-col gap-2 bg-tone-1 p-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <span className="text-base font-semibold">{item.term}</span>
                <span className="text-sm text-fg-subtle">
                  {item.year} · {item.where}
                </span>
              </div>
              <blockquote className="m-0 text-base">“{item.passage}”</blockquote>
              <div>
                <Button size="sm" disabled={accepted.includes(item.term)} onClick={() => accept(item.term, `Added “${item.term}” to the knowledge records with its passage`)}>
                  {accepted.includes(item.term) ? "Added" : "Add to the knowledge records"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-3" aria-label="Relations">
        <h3 className="m-0 text-base font-semibold">Relations</h3>
        <Table>
          <TableHead>
            <TableRow>
              <TableHeader>Relation</TableHeader>
              <TableHeader>Person</TableHeader>
              <TableHeader numeric>Passages</TableHeader>
              <TableHeader>
                <span className="sd-sr-only">Open</span>
              </TableHeader>
            </TableRow>
          </TableHead>
          <TableBody>
            {PROFILE.relations.map((relation) => (
              <TableRow key={`${relation.verb}-${relation.person}`}>
                <TableCell>{relation.verb}</TableCell>
                <TableCell>{relation.person}</TableCell>
                <TableCell numeric>{relation.count}</TableCell>
                <TableCell>
                  <Button size="sm" variant="ghost" onClick={() => setReading(relation)}>
                    Read the passages
                  </Button>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </section>

      <section className="flex flex-col gap-4" aria-label="Positions">
        <h3 className="m-0 text-base font-semibold">Positions</h3>
        <ul className="m-0 flex list-none flex-col gap-6 p-0">
          {PROFILE.positions.map((position) => (
            <li key={position.id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-base font-semibold">{position.claim}</span>
                {position.changed && <Badge tone="warning">Changed between {position.earlier.year} and {position.later.year}</Badge>}
              </div>
              <div className={`grid gap-4 ${position.later ? "md:grid-cols-2" : ""}`}>
                <Passage {...position.earlier} />
                {position.later && <Passage {...position.later} />}
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Button size="sm" disabled={accepted.includes(position.id)} onClick={() => accept(position.id, `Attributed to ${PROFILE.name}${position.later ? " with both years" : ""} as a Claim`)}>
                  {accepted.includes(position.id) ? "Accepted as an attributed Claim" : position.later ? "Accept both as dated Claims" : "Accept as an attributed Claim"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

export function PeopleTab({ params, nameMode, onNameMode }) {
  const [view, setView] = useState(params.get("view") ?? "holdings");
  const [job, setJob] = useState({ state: "running" });
  return (
    <div className="flex flex-col gap-8">
      <SegmentedControl label="People view" inline wrap value={view} onValueChange={setView}>
        <Segment value="holdings">Proposals and name check</Segment>
        <Segment value="profile">Person page: Edith Marren</Segment>
      </SegmentedControl>
      {view === "holdings" ? <Holdings nameMode={nameMode} onNameMode={onNameMode} /> : <Profile job={job} onJob={setJob} />}
    </div>
  );
}

