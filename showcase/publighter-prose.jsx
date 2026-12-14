import { Avatar, Badge, Button, GutterBlock, HoverCard, Mark } from "../src/react/index.js";
import { DEFAULT_COLOR_MAP, RECORDS, toneOf } from "./publighter-data.js";
import { PreviewCard } from "./publighter-card.jsx";

/**
 * The open scene as data, so the page and its word count read the same text.
 * A part is a string or one object: a comment on a span, a suggestion, a
 * mention of a record, a place name the book already knows, a footnote, or a
 * repeated phrase the writing check found.
 */
export const BODY = [
  {
    id: "p1",
    parts: [
      "The nine o'clock train to Brindle Cross was late, and by the time it reached the viaduct the snow had stopped pretending to be anything but permanent. Ines Calloway pressed her forehead to the glass and watched the valley fill with a blue light that belonged to neither day nor night.",
    ],
  },
  {
    id: "p2",
    comment: "c-1",
    parts: [
      "She had one suitcase, a letter from a solicitor she ",
      { check: "had never" },
      " met, and ",
      { comment: "c-1", text: "a key that weighed more than it had any right to" },
      ". The letter said the bindery was hers. It did not say what a bindery was for, now that nobody in the town read anything longer than a notice.",
    ],
  },
  {
    id: "p3",
    parts: [
      "The station at ",
      { place: "r-brindle", text: "Brindle Cross" },
      " was a single lamp and a bench. ",
      { mention: "r-tomas", text: "Tomas Veale" },
      " was waiting under the lamp, as the letter had promised, with his collar up and a card that read CALLOWAY in capitals so careful they looked drawn with a ruler. He had been her aunt's apprentice for thirty years, and he shook her hand as if it might come off.",
      { footnote: 1 },
    ],
  },
  {
    id: "p4",
    parts: [
      "“You'll want to see the shop before you see your bed,” he said. She did not argue. The road up from the station was ",
      { suggestion: "s-1" },
      ", and neither of them spoke until the shop came into view, shuttered, with a single book lying open in the window.",
    ],
  },
  {
    id: "p5",
    comment: "c-2",
    parts: [
      "It was the open book that undid her. Her aunt ",
      { check: "had never" },
      " left a book open in her life; she called it ",
      { em: "letting the damp in" },
      ". Ines stood in the road with her suitcase and understood, for the first time, that ",
      { comment: "c-2", text: "someone had been in the shop since the funeral" },
      ".",
    ],
  },
];

export const FOOTNOTE = "Tomas learned the trade in the old guild workshop on Pell Street, which closed the year the railway reached the valley.";

const wordsOf = (text) => text.split(/\s+/).filter(Boolean).length;

/** Words the page holds now: a pending suggestion counts the text it would insert, and a footnote counts nowhere. */
export function proseWords(suggestion) {
  return BODY.flatMap((block) => block.parts).reduce((sum, part) => {
    if (typeof part === "string") return sum + wordsOf(part);
    if (part.footnote) return sum;
    if (part.suggestion) return sum + wordsOf(suggestion.state === "rejected" ? suggestion.from : suggestion.to);
    return sum + wordsOf(part.text ?? part.check ?? part.em);
  }, 0);
}

/** A run of text with every match of the find query marked. */
export function Found({ text, query, at }) {
  const needle = query.trim().toLowerCase();
  if (!needle) return text;
  const pieces = [];
  let from = 0;
  for (let hit = text.toLowerCase().indexOf(needle); hit >= 0; hit = text.toLowerCase().indexOf(needle, from)) {
    pieces.push(text.slice(from, hit));
    pieces.push(
      <Mark key={hit} kind="find" active={at.n++ === 0}>
        {text.slice(hit, hit + needle.length)}
      </Mark>,
    );
    from = hit + needle.length;
  }
  pieces.push(text.slice(from));
  return pieces;
}

const shownOf = (suggestion) => (suggestion.state === "accepted" ? suggestion.to : suggestion.state === "rejected" ? suggestion.from : `${suggestion.from} ${suggestion.to}`);

/** The count of find matches in the page, counted run by run exactly as the page marks them. */
export function findCount(query, suggestion, opening) {
  const needle = query.trim().toLowerCase();
  if (!needle) return 0;
  const runs = opening !== null
    ? [opening]
    : BODY.flatMap((block) => block.parts).map((part) => (typeof part === "string" ? part : part.suggestion ? shownOf(suggestion) : (part.text ?? part.check ?? part.em ?? "")));
  return runs.reduce((sum, run) => sum + run.toLowerCase().split(needle).length - 1, 0);
}

function Part({ part, work }) {
  const { find: { query: find }, suggestion, threads, checks, activeThread, checkView, onThread, onRecord, colorMap = DEFAULT_COLOR_MAP } = work;
  const at = work.firstFind;
  const found = (text) => <Found text={text} query={find} at={at} />;
  if (typeof part === "string") return found(part);
  if (part.em) return <em>{found(part.em)}</em>;
  if (part.check) {
    if (checks.length === 0) return found(part.check);
    const check = checks[0];
    return (
      <HoverCard
        openDelay={70}
        closeDelay={100}
        label="Writing check"
        className="p-0!"
        content={
          <PreviewCard
            tone={colorMap.attention}
            kicker="Writing check"
            title={check.kind}
            badge={`${check.places} places`}
            footer={
              <>
                <Button size="sm" variant="ghost" onClick={() => (work.setInspector(true), work.setTab("assist"), work.setCheckView(true))}>
                  Open in Assist
                </Button>
                <Button size="sm" variant="ghost" onClick={() => work.dismissCheck(check.id)}>
                  Dismiss
                </Button>
              </>
            }
          >
            <p className="m-0">{check.message}</p>
          </PreviewCard>
        }
      >
        <Mark kind="check" tabIndex={0} data-cable-target="check:k-1" active={checkView && part === work.firstCheck} onClick={() => (work.setInspector(true), work.setTab("assist"), work.setCheckView(true))}>
          {found(part.check)}
        </Mark>
      </HoverCard>
    );
  }
  if (part.comment) {
    const thread = threads.find((item) => item.id === part.comment);
    const first = thread.replies[0];
    const more = thread.replies.length - 1;
    return (
      <HoverCard
        openDelay={70}
        closeDelay={100}
        label="Comment preview"
        className="p-0!"
        content={
          <PreviewCard
            tone={thread.resolved ? colorMap.done : colorMap.attention}
            landmark="comment-preview"
            kicker="Comment"
            title={first ? first.who : "Thread"}
            badge={thread.resolved ? "Resolved" : "Open"}
            footer={
              <>
                <Button size="sm" variant="ghost" onClick={() => onThread(thread.id)}>
                  Open thread
                </Button>
                <Button size="sm" variant="ghost" onClick={() => work.resolve(thread.id)}>
                  {thread.resolved ? "Reopen" : "Resolve"}
                </Button>
              </>
            }
          >
            {first && (
              <>
                <div className="flex items-center gap-2 text-3xs text-fg-subtle">
                  <Avatar name={first.who} size="sm" />
                  <span>{first.when}</span>
                  {more > 0 && <span>· {more === 1 ? "1 reply" : `${more} replies`}</span>}
                </div>
                <p className="m-0 text-fg">{first.text}</p>
              </>
            )}
          </PreviewCard>
        }
      >
        <Mark kind="comment" data-cable-target={`comment:${thread.id}`} resolved={thread.resolved} active={activeThread === thread.id} onClick={() => onThread(thread.id)}>
          {found(part.text)}
        </Mark>
      </HoverCard>
    );
  }
  if (part.mention) {
    const record = RECORDS.find((item) => item.id === part.mention);
    return (
      <HoverCard
        openDelay={70}
        closeDelay={100}
        label={record.name}
        className="p-0!"
        content={
          <PreviewCard
            tone={colorMap[record.kind.toLowerCase()]}
            kicker={`${record.mentions} mentions in book`}
            title={record.name}
            badge={record.kind}
            footer={
              <Button size="sm" variant="ghost" onClick={() => onRecord(part.mention)}>
                Open record
              </Button>
            }
          >
            <p className="m-0">{record.note}</p>
          </PreviewCard>
        }
      >
        <Mark kind="mention" data-cable-target={`record:${part.mention}`} who={toneOf(colorMap.character) ? `var(--sd-${toneOf(colorMap.character)})` : undefined} href="#knowledge" onClick={(event) => (event.preventDefault(), onRecord(part.mention))}>
          {found(part.text)}
        </Mark>
      </HoverCard>
    );
  }
  if (part.place) {
    const record = RECORDS.find((item) => item.id === part.place);
    return (
      <HoverCard
        openDelay={70}
        closeDelay={100}
        label={record.name}
        className="p-0!"
        content={
          <PreviewCard
            tone={colorMap[record.kind.toLowerCase()]}
            kicker={`${record.mentions} mentions in book`}
            title={record.name}
            badge={record.kind}
            footer={
              <Button size="sm" variant="ghost" onClick={() => onRecord(part.place)}>
                Open record
              </Button>
            }
          >
            <p className="m-0">{record.note}</p>
          </PreviewCard>
        }
      >
        <Mark kind="entity" tabIndex={0} data-cable-target={`record:${part.place}`} onClick={() => onRecord(part.place)}>
          {found(part.text)}
        </Mark>
      </HoverCard>
    );
  }
  if (part.footnote) {
    return (
      <sup>
        <HoverCard
          openDelay={70}
          closeDelay={100}
          label={`Footnote ${part.footnote}`}
          className="p-0!"
          content={
            <PreviewCard
              tone={colorMap.chapter}
              kicker="Footnote"
              title={`Note ${part.footnote}`}
              footer={
                <Button size="sm" variant="ghost" onClick={() => (work.setInspector(true), work.setTab("pack"))}>
                  Open source pack
                </Button>
              }
            >
              <p className="m-0">{FOOTNOTE}</p>
            </PreviewCard>
          }
        >
          <Mark kind="entity" className="relative after:absolute after:-inset-x-5 after:-inset-y-4 after:content-['']" aria-label={`Footnote ${part.footnote}`} onClick={() => document.getElementById("fn-1")?.scrollIntoView({ block: "center" })}>
            {part.footnote}
          </Mark>
        </HoverCard>
      </sup>
    );
  }
  if (suggestion.state === "accepted") return found(suggestion.to);
  if (suggestion.state === "rejected") return found(suggestion.from);
  return (
    <HoverCard
      openDelay={70}
      closeDelay={100}
      label="Suggestion preview"
      className="p-0!"
      content={
        <PreviewCard
          tone={colorMap.draft}
          landmark="suggestion-preview"
          kicker={`Suggestion · by ${suggestion.by}`}
          title="Replace phrase"
          badge="Pending"
          footer={
            <>
              <Button size="sm" tone={toneOf(colorMap.done)} onClick={() => work.decide("accepted")}>
                Accept
              </Button>
              <Button size="sm" tone={toneOf(colorMap.danger)} onClick={() => work.decide("rejected")}>
                Reject
              </Button>
              <Button size="sm" variant="ghost" onClick={() => (work.setInspector(true), work.setTab("suggestions"))}>
                Open in rail
              </Button>
            </>
          }
        >
          <p className="m-0 text-fg">
            <Mark kind="delete">{suggestion.from}</Mark> <Mark kind="insert">{suggestion.to}</Mark>
          </p>
          <p className="m-0 text-fg-subtle">{suggestion.note}</p>
        </PreviewCard>
      }
    >
      <span tabIndex={0} className="inline" data-cable-target={`suggestion:${suggestion.id}`}>
        <Mark kind="delete" data-suggestion-id={suggestion.id}>
          {found(suggestion.from)}
        </Mark>{" "}
        <Mark kind="insert" data-suggestion-id={suggestion.id}>
          {found(suggestion.to)}
        </Mark>
      </span>
    </HoverCard>
  );
}

/** The scene's paragraphs, with a gutter marker beside each block that carries a comment. */
export function Prose({ work }) {
  const firstCheck = BODY.flatMap((block) => block.parts).find((part) => part.check);
  const view = { ...work, firstFind: { n: 0 }, firstCheck };
  const aiTone = toneOf(work.colorMap?.ai ?? "extra");
  const doneTone = toneOf(work.colorMap?.done ?? "success");
  const dangerTone = toneOf(work.colorMap?.danger ?? "danger");
  return (
    <>
      {BODY.map((block) => {
        const thread = block.comment ? work.threads.find((item) => item.id === block.comment) : null;
        const marker = thread && {
          count: thread.replies.length,
          label: `${thread.replies.length} ${thread.replies.length === 1 ? "comment" : "comments"}`,
          resolved: thread.resolved,
          active: work.activeThread === thread.id,
          onClick: () => work.onThread(thread.id),
        };
        return (
          <GutterBlock key={block.id} as="p" marker={marker} data-caret={block.id === "p3" ? "" : undefined}>
            {block.parts.map((part, index) => (
              <Part key={index} part={part} work={view} />
            ))}
          </GutterBlock>
        );
      })}
      {work.aiCommitted?.map((text, index) => (
        <p key={`committed-${index}`}>
          <Found text={text} query={work.find.query} at={view.firstFind} />
        </p>
      ))}
      {work.aiDraft && (
        <div
          data-cable-target="ai:draft"
          data-tone={aiTone}
          className="my-4 border-s-2 border-(--tone) ps-4 indent-0!"
        >
          <p className="m-0 indent-0!">
            <Found text={work.aiDraft.text} query={work.find.query} at={view.firstFind} />
          </p>
          <div className="mt-2 flex flex-wrap items-center gap-2 font-sans text-2xs">
            <Badge tone={aiTone}>AI · {work.aiDraft.action}</Badge>
            <Button size="sm" tone={doneTone} onClick={work.keepAi}>
              Keep
            </Button>
            <Button size="sm" variant="ghost" tone={dangerTone} onClick={work.discardAi}>
              Discard
            </Button>
          </div>
        </div>
      )}
    </>
  );
}
