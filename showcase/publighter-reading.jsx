import { useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, Field, Icon, Input, Mark, Segment, SegmentedControl, Select, Switch, Textarea } from "../src/react/index.js";
import { READING } from "./publighter-research-extra.js";

const VERDICT_TONE = { faithful: "success", partly: "pending", misreads: "danger", notfound: undefined };
const TARGETS = [
  ["claim", "Attribution and Claim"],
  ["note", "Note on the author's passage"],
];

function Marked({ text, mark }) {
  const at = text.indexOf(mark);
  if (at < 0) return text;
  return (
    <>
      {text.slice(0, at)}
      <Mark kind="check">{mark}</Mark>
      {text.slice(at + mark.length)}
    </>
  );
}

function Verdicts({ value, onChange }) {
  return (
    <div className="flex flex-col gap-2" role="radiogroup" aria-label="Verdict">
      <div className="flex flex-wrap gap-2">
        {READING.verdicts.map((item) => (
          <Button key={item.id} size="sm" role="radio" aria-checked={value === item.id} aria-pressed={value === item.id} tone={value === item.id ? VERDICT_TONE[item.id] : undefined} onClick={() => onChange(item.id)}>
            {item.label}
            {item.id === READING.proposed && <span className="text-fg-subtle"> · proposed</span>}
          </Button>
        ))}
      </div>
    </div>
  );
}

export function ReadingTab({ params }) {
  const [input, setInput] = useState(params.get("input") ?? "text");
  const [solo, setSolo] = useState(params.get("solo") === "1");
  const [text, setText] = useState(READING.pasted);
  const [verdict, setVerdict] = useState(READING.proposed);
  const [target, setTarget] = useState("claim");
  const [claimVerdict, setClaimVerdict] = useState("refuted");
  const [done, setDone] = useState(false);
  const imageBlocked = solo && input === "image";
  return (
    <div className="flex flex-col gap-8">
      <section className="flex flex-col gap-4" aria-label="The reading">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="m-0 text-[1.125rem] font-semibold tracking-(--tracking-tight)">Reading check</h2>
          <SegmentedControl label="Input" inline value={input} onValueChange={setInput} className="ms-auto">
            <Segment value="text">Paste text</Segment>
            <Segment value="image">Drop an image</Segment>
          </SegmentedControl>
          <Switch label="Solo mode" checked={solo} onChange={(event) => setSolo(event.target.checked)} />
        </div>
        {input === "text" ? (
          <Field label="What the other writer says">
            <Textarea rows={4} value={text} onChange={(event) => setText(event.target.value)} />
          </Field>
        ) : (
          <div className="flex flex-col items-center gap-3 border border-dashed border-line-strong bg-tone-1 px-6 py-10 text-center" role="group" aria-label="Image drop zone">
            <Icon name="image" />
            <span className="text-base font-medium">{imageBlocked ? "Solo mode refuses images" : "Drop a photo or scan of the page"}</span>
            <span className="text-sm text-fg-subtle">{imageBlocked ? "Switch Solo mode off to let the vision model read it, or paste the text instead." : "The configured vision model reads its text. You check the result before it is used."}</span>
            <Button size="sm" disabled={imageBlocked}>
              Choose an image
            </Button>
          </div>
        )}
        <div className="grid gap-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Field label="Its reference">
            <Input value={READING.reference} readOnly />
          </Field>
          <Field label="Found in a held edition">
            <Input value="Chapter 3, section 12, page 58" readOnly />
          </Field>
        </div>
      </section>

      <section className="flex flex-col gap-4" aria-label="Both passages">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="m-0 text-base font-semibold">Both passages</h3>
          <Badge tone="danger">Quote not found</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <figure className="m-0 flex min-w-0 flex-col gap-2 bg-tone-1 p-4">
            <figcaption className="text-sm text-fg-subtle">The reading, Voss, 1958, p. 41</figcaption>
            <blockquote className="m-0 text-base">
              <Marked text={text} mark={READING.quoted} />
            </blockquote>
          </figure>
          <figure className="m-0 flex min-w-0 flex-col gap-2 bg-tone-1 p-4">
            <figcaption className="text-sm text-fg-subtle">
              {READING.found.edition} · {READING.found.place}
            </figcaption>
            <blockquote className="m-0 text-base">
              <Mark kind="find">{READING.found.text.split(",")[0]}</Mark>
              {READING.found.text.slice(READING.found.text.split(",")[0].length)}
            </blockquote>
          </figure>
        </div>
        <p className="m-0 text-base text-fg-muted">{READING.quoteCheck.message}</p>
      </section>

      <section className="flex flex-col gap-4" aria-label="Verdict">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="m-0 text-base font-semibold">Verdict</h3>
          <Badge tone="pending">Candidate until you accept it</Badge>
        </div>
        <Verdicts value={verdict} onChange={setVerdict} />
        <p className="m-0 text-base">{READING.reason}</p>
      </section>

      <section className="flex flex-col gap-4" aria-label="Accept">
        <div className="flex flex-wrap items-end gap-4">
          <SegmentedControl label="Accept into" inline wrap value={target} onValueChange={setTarget}>
            {TARGETS.map(([key, label]) => (
              <Segment key={key} value={key}>
                {label}
              </Segment>
            ))}
          </SegmentedControl>
          {target === "claim" && (
            <Field label="Project verdict on the reading">
              <Select value={claimVerdict} onChange={(event) => setClaimVerdict(event.target.value)}>
                {READING.claimVerdicts.map((key) => (
                  <option key={key}>{key}</option>
                ))}
              </Select>
            </Field>
          )}
          <Button variant="primary" disabled={done} onClick={() => (setDone(true), toast(target === "claim" ? `Attributed to Voss as a Claim, verdict ${claimVerdict}, with both passages` : "Added a note on Ellery's passage"))}>
            {done ? "Accepted" : target === "claim" ? "Accept into a Claim" : "Accept as a note"}
          </Button>
        </div>
      </section>
    </div>
  );
}
