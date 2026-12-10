import { useState } from "react";
import { toast } from "../src/js/index.js";
import { Badge, Button, Field, Icon, Input, Mark, Segment, SegmentedControl, Select, Switch, Textarea } from "../src/react/index.js";
import { READING } from "./publighter-research-extra.js";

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

function Verdicts({ value, proposed, onChange }) {
  return (
    <SegmentedControl label="Verdict" inline wrap value={value ?? ""} onValueChange={onChange}>
      {READING.verdicts.map((item) => (
        <Segment key={item.id} value={item.id}>
          {item.label}
          {item.id === proposed && <span className="text-fg-subtle"> · proposed</span>}
        </Segment>
      ))}
    </SegmentedControl>
  );
}

const labelOf = (id) => READING.verdicts.find((item) => item.id === id)?.label ?? id;
const capital = (word) => word.charAt(0).toUpperCase() + word.slice(1);

export function ReadingTab({ params }) {
  const [input, setInput] = useState(params.get("input") ?? "text");
  const [solo, setSolo] = useState(params.get("solo") === "1");
  const [text, setText] = useState(READING.pasted);
  const [picked, setPicked] = useState(null);
  const [target, setTarget] = useState("claim");
  const [claimVerdict, setClaimVerdict] = useState("refuted");
  const [done, setDone] = useState(false);
  const imageBlocked = solo && input === "image";
  const proposed = solo ? null : READING.proposed;
  const verdict = picked ?? proposed;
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
            <Button size="sm" disabled={imageBlocked} onClick={() => (setInput("text"), toast("Read the page: 31 words. Check the text before you use it."))}>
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
          <Badge tone="pending">{solo ? "Your own verdict" : "Candidate until you accept it"}</Badge>
        </div>
        <Verdicts value={verdict} proposed={proposed} onChange={setPicked} />
        {!solo && verdict === READING.proposed && <p className="m-0 text-base">{READING.reason}</p>}
        {!solo && verdict !== READING.proposed && <p className="m-0 text-base text-fg-muted">The model proposed {labelOf(READING.proposed).toLowerCase()}. You chose {labelOf(verdict).toLowerCase()}.</p>}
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
                  <option key={key} value={key}>
                    {capital(key)}
                  </option>
                ))}
              </Select>
            </Field>
          )}
          <Button variant="primary" disabled={done || verdict === null} onClick={() => (setDone(true), toast(target === "claim" ? `Attributed to Voss as a Claim, reading ${labelOf(verdict).toLowerCase()}, project verdict ${claimVerdict}, with both passages` : "Added a note on Ellery's passage"))}>
            {done ? "Accepted" : target === "claim" ? "Accept into a Claim" : "Accept as a note"}
          </Button>
        </div>
      </section>
    </div>
  );
}
