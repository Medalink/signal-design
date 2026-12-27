/**
 * Types for `signal-design/react`. Props extend the element each component
 * renders, so every native attribute and `ref` (a plain prop in React 19) is
 * accepted and passed through.
 */
import type { IconName } from "../js/icons.js";
import type { AtlasSpec, AtlasController, AtlasOptions, AtlasView, AtlasCamera, AtlasFilter, AtlasSettle, AtlasSelection } from "../js/atlas.js";
import type { ArtCue, ArtEditorOptions, ArtHandle, ArtId, ArtName, ArtOptions } from "../js/art/index.js";
import type { ArcLine, ArcState, ArcSweep, DecorOptions, ParticleOptions, PlaceAnchor, PredictDetail, TelemetryStats } from "../js/index.js";
import type { ComponentProps, ElementType, HTMLAttributes, MouseEvent, MouseEventHandler, ReactElement, ReactNode, Ref, SyntheticEvent } from "react";

export type { TelemetryStats };
export type { AtlasController, AtlasLanguage, AtlasStrings, AtlasTextStatus } from "../js/atlas.js";
export type Tone = "accent" | "success" | "danger" | "warning" | "pending" | "extra" | "neutral";

export interface DeviceProps extends ComponentProps<"div"> {
  orientation?: "portrait" | "landscape" | undefined;
  aspectRatio?: number | string | undefined;
}
export interface DevicePhoneProps extends DeviceProps {
  camera?: boolean | undefined;
}
export interface DeviceBrowserProps extends DeviceProps {
  address?: string | undefined;
}
export function DevicePhone(props: DevicePhoneProps): ReactElement;
export function DeviceTablet(props: DeviceProps): ReactElement;
export function DeviceLaptop(props: DeviceProps): ReactElement;
export function DeviceBrowser(props: DeviceBrowserProps): ReactElement;
export function DeviceSpread(props: ComponentProps<"div">): ReactElement;

/* ---- Buttons ----------------------------------------------------------- */

export type ButtonVariant = "default" | "primary" | "ghost" | "link";
export type ButtonSize = "sm" | "md" | "lg";

export interface ButtonClassOptions {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  block?: boolean | undefined;
  className?: string | undefined;
}
/** The `sd-btn` classes, for a link or any other element that should look like a button. */
export function buttonClass(options?: ButtonClassOptions): string;

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  /** Full width. */
  block?: boolean | undefined;
  tone?: Tone | undefined;
  /** Sets `aria-busy` once the wait passes 200ms, and keeps it for at least 500ms. The label stays. */
  busy?: boolean | undefined;
}
export function Button(props: ButtonProps): ReactElement;

export interface IconButtonProps extends Omit<ComponentProps<"button">, "aria-label"> {
  /** The accessible name. */
  label: string;
  variant?: ButtonVariant | undefined;
  size?: ButtonSize | undefined;
  tone?: Tone | undefined;
}
export function IconButton(props: IconButtonProps): ReactElement;

/* ---- Icons ------------------------------------------------------------- */

export type { IconName };

export interface IconProps extends Omit<ComponentProps<"svg">, "children"> {
  /** Which icon of the set. */
  name: IconName;
  /** Makes the icon an image with this name. Without it the icon is decorative (`aria-hidden`). */
  label?: string | undefined;
}
/** An icon of the set as an inline SVG sized to the text beside it. Pass `label` only when no text or control names it. */
export function Icon(props: IconProps): ReactElement;

/* ---- Art ----------------------------------------------------------------- */

export interface ArtProps extends Omit<ComponentProps<"span">, "children">, Omit<ArtOptions, "id"> {
  name: ArtName;
  artId?: ArtId | undefined;
  avatarSize?: AvatarSize | undefined;
  playerRef?: Ref<ArtHandle> | undefined;
  reaction?: ArtCue | null | undefined;
  tone?: Tone | undefined;
  muted?: boolean | undefined;
  flip?: boolean | undefined;
  /** Makes it an image with this name; without it the art is decorative. */
  label?: string | undefined;
}
export function Art(props: ArtProps): ReactElement;
type EditorProps<T> = T extends { id: ArtId } ? Omit<T, "id"> & { artId: ArtId } : Omit<T, "id"> & { artId?: undefined };
export type ArtEditorProps = EditorProps<ArtEditorOptions> & Omit<ComponentProps<"div">, "children" | "onChange" | "onLoad">;
export function ArtEditor(props: ArtEditorProps): ReactElement;

/* ---- Arc rings ---------------------------------------------------------- */

export interface ArcsProps extends Omit<ComponentProps<"span">, "children"> {
  /** What the work is doing. An unknown name is `wait`. Write the matching `label` when it changes. */
  state?: ArcState | undefined;
  /** 1 to 6 rings. Default 3. */
  lines?: number | undefined;
  /** 1 to 8 arcs per ring. Default 3. */
  cuts?: number | undefined;
  /** 0 to 100, read by `progress` only. Without it the ring fills and empties in a loop. */
  value?: number | undefined;
  /** Calls still running, counted inward from the outer ring; read by `parallel` only. Default all. */
  active?: number | undefined;
  /** The clock coasts to a stop on the current frame. */
  paused?: boolean | undefined;
  /** How the arcs are drawn. Default `flat`. */
  line?: ArcLine | undefined;
  /** One color per ring from the outer ring, cycling, as CSS colors or `var(--sd-*)` tokens. */
  colors?: readonly string[] | undefined;
  /** Colors spread evenly in a gradient around the rings, closing back to the first. Wins over `colors`. */
  sweep?: readonly string[] | undefined;
  /** How the `sweep` moves. Default `pinned`. */
  sweepMode?: ArcSweep | undefined;
  particles?: boolean | Omit<ParticleOptions, "path" | "mask"> | undefined;
  tone?: Tone | undefined;
  /** `sm` sits beside text (1.25em), `lg` is 160px. Default 48px. */
  size?: "sm" | "md" | "lg" | undefined;
  /** The accessible name. Default: the `arcs.<state>` label. */
  label?: string | undefined;
}
/** Arc rings. `role="status"`, or a `progressbar` for `progress` with a `value`. */
export function Arcs(props: ArcsProps): ReactElement;

export interface AtlasProps extends Omit<ComponentProps<"div">, "children" | "ref" | "onSelect">, AtlasOptions {
  spec: AtlasSpec;
  /** Receives the controller after language and number formatting updates. */
  ref?: Ref<AtlasController> | undefined;
  /** Fires after visible text and drawing finish, even during background search. Later matches can settle again. */
  onSettle?: ((result: AtlasSettle) => void) | undefined;
  onViewMode?: ((view: AtlasView) => void) | undefined;
  chartTheme?: "mono" | "spectrum" | undefined;
  onSelect?: ((selection: AtlasSelection | null) => void) | undefined;
  onView?: ((camera: AtlasCamera & { view: AtlasView }) => void) | undefined;
  onFilter?: ((filter: AtlasFilter) => void) | undefined;
}
export function Atlas(props: AtlasProps): ReactElement;

export function useParticles(ref: { readonly current: HTMLElement | SVGElement | null }, options?: boolean | ParticleOptions): void;

/* ---- Row decorator ------------------------------------------------------ */

/** What `Decor`'s `ref` holds: the way to feed a voice row without rendering. */
export interface DecorHandle {
  /** Writes a reading into the row's level history, as `decorLevel(row, peak, average)` does: linear amplitudes from 0 to 1, `average` defaulting to `peak`. Call it as often as you like; it never renders. */
  level(peak: number, average?: number): void;
  /** Tells the row about the link its voice came over, as `decorQuality(row, quality, fate)` does. It never renders. */
  quality(quality: number | null, fate?: "heard" | "repaired" | "dropped"): void;
}
export interface DecorProps extends Omit<ComponentProps<"canvas">, "children" | "width" | "height" | "color" | "ref">, DecorOptions {
  ref?: Ref<DecorHandle> | undefined;
}
/**
 * A decorator for the element it is a child of, behind its text, around it or in front of it. Renders the
 * `aria-hidden` canvas only; give the parent no `data-sd-decor`. The custom color is `--sd-decor-color` in `style`.
 * For the voice kind, feed levels through the `ref` (`ref.current.level(peak, average)`), and let the engine write
 * `data-sd-talker` on the parent: React must not render it.
 */
export function Decor(props: DecorProps): ReactElement;

/* ---- Fields and controls ----------------------------------------------- */

export interface FieldProps extends Omit<ComponentProps<"div">, "children"> {
  label?: ReactNode | undefined;
  hint?: ReactNode | undefined;
  /** Shown instead of the hint, marks the control `aria-invalid` and points `aria-describedby` at it. */
  error?: ReactNode | undefined;
  /** Small text beside the label, such as "optional". */
  aside?: ReactNode | undefined;
  /** Passed to the control as `required`. */
  required?: boolean | undefined;
  children: ReactNode;
}
/** Owns the label, hint and error. The `Input`, `Textarea` or `Select` inside takes its id and ARIA from it. */
export function Field(props: FieldProps): ReactElement;

export interface WhitespaceHintProps {
  /**
   * Draws a warning under the field, with a Clean button, while the value has leading or trailing spaces,
   * tabs, exotic spaces, zero-width characters or separators (and line breaks in an `Input`). React renders
   * it, so leave out `data-sd-input-hint`. Words come from `setLabels` (`inputhint.*`).
   */
  whitespaceHint?: boolean | undefined;
}
export function Input(props: ComponentProps<"input"> & WhitespaceHintProps): ReactElement;
export interface ConfirmInputProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "id"> {
  /** The exact phrase to type. No trimming, no case folding. */
  expected: string;
  /** Replaces the default "Type <phrase> to confirm" label text before the phrase. */
  label?: ReactNode | undefined;
  /** Controlled value; leave out for an uncontrolled input. */
  value?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Called with whether the value equals `expected`, on mount and on every change of that answer. */
  onMatchChange?: ((matched: boolean) => void) | undefined;
  id?: string | undefined;
}
/** A field that unlocks a dangerous action once its input holds `expected` (never matches empty `expected`). React renders the state, so it carries no `data-sd-confirm` attribute. Inside a `Dialog`, reset controlled `value` on close or pass `unmountOnClose`. */
export function ConfirmInput(props: ConfirmInputProps): ReactElement;
export function Textarea(props: ComponentProps<"textarea"> & WhitespaceHintProps): ReactElement;
export function Select(props: ComponentProps<"select">): ReactElement;

export interface CheckboxProps extends Omit<ComponentProps<"input">, "type" | "className" | "children"> {
  label: ReactNode;
  description?: ReactNode | undefined;
  /** On the label; `ref` and the other props reach the input. */
  className?: string | undefined;
}
/**
 * A checkbox with no text beside it, named by `aria-label` or `aria-labelledby`, such as one in a table cell or a toolbar.
 * It is a union of the two names, so `Omit` of it loses the requirement; wrap it with an intersection and a rest
 * destructure (`props: BareCheckboxProps & { dense?: boolean }`), which keeps it.
 */
export type BareCheckboxProps = Omit<CheckboxProps, "label" | "description"> & { label?: undefined; description?: undefined } & ({ "aria-label": string } | { "aria-labelledby": string });
/** `Omit` that keeps each member of a union, so the bare type still requires its name. */
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
/** The props of a `Switch` with a label: those of a `Checkbox` without `role`. One object type, so `Omit` of it spreads back into `Switch`. */
export type SwitchProps = Omit<CheckboxProps, "role">;
/** A `Switch` with no text beside it, named by `aria-label` or `aria-labelledby`. */
export type BareSwitchProps = DistributiveOmit<BareCheckboxProps, "role">;
/** With a `label` (`CheckboxProps`), or with only `aria-label` or `aria-labelledby` (`BareCheckboxProps`). */
export function Checkbox(props: BareCheckboxProps): ReactElement;
export function Checkbox(props: CheckboxProps): ReactElement;
/** With a `label` (`SwitchProps`), or with only `aria-label` or `aria-labelledby` (`BareSwitchProps`). */
export function Switch(props: BareSwitchProps): ReactElement;
export function Switch(props: SwitchProps): ReactElement;

/* ---- Static parts ------------------------------------------------------ */

export interface BadgeProps extends ComponentProps<"span"> {
  tone?: Tone | undefined;
  solid?: boolean | undefined;
}
export function Badge(props: BadgeProps): ReactElement;

export interface SnippetProps extends Omit<HTMLAttributes<HTMLElement>, "children" | "onCopy"> {
  ref?: Ref<HTMLElement> | undefined;
  /** The line shown and copied. It scrolls sideways when long and is never cut. */
  text: string;
  /** A leading mark such as `$`, left out of a selection. Omit it for a SHA or a URL. */
  prompt?: string | undefined;
  /** Shrinks the snippet to its text instead of the full row. */
  inline?: boolean | undefined;
  tone?: Tone | undefined;
  /** The button's text. Default "Copy". */
  copyLabel?: string | undefined;
  /** The button's text for a moment after a copy. Default "Copied". */
  copiedLabel?: string | undefined;
  /** Called with `text` after it reached the clipboard. */
  onCopy?: ((text: string) => void) | undefined;
}
export function Snippet(props: SnippetProps): ReactElement;

export interface CountBadgeProps extends Omit<ComponentProps<"span">, "children"> {
  value: number;
  /** Shows `max+` above it. Default 99. */
  max?: number | undefined;
  /** Makes the count read as "label: value". */
  label?: string | undefined;
  tone?: Tone | undefined;
  /** Pin to the corner of a positioned parent. */
  corner?: boolean | undefined;
  hideZero?: boolean | undefined;
}
export function CountBadge(props: CountBadgeProps): ReactElement | null;

export type AvatarStatus = "online" | "away" | "afk" | "busy" | "offline";
type AvatarSize = "sm" | "md" | "lg" | "xl";
export interface AvatarProps extends Omit<ComponentProps<"span">, "children"> {
  /** The accessible name, and the initials when there is no `src`. */
  name: string;
  src?: string | undefined;
  size?: AvatarSize | undefined;
  tone?: Tone | undefined;
  status?: AvatarStatus | undefined;
}
export function Avatar(props: AvatarProps): ReactElement;
export function AvatarStack(props: ComponentProps<"span">): ReactElement;

export interface AvatarGridProps extends Omit<ComponentProps<"span">, "children"> {
  /** Who is in the chat; the first four show, one letter or picture each. */
  members: Pick<AvatarProps, "name" | "src" | "tone">[];
  /** The accessible name of the whole grid. Default: the shown members' names joined by commas. */
  label?: string | undefined;
  size?: AvatarSize | undefined;
}
/** A group chat's avatar, up to four members two by two (`sd-avatar-grid`). */
export function AvatarGrid(props: AvatarGridProps): ReactElement;

export interface ThreadChipProps extends Omit<ComponentProps<"button">, "children"> {
  /** Who replied; the first three show as avatars. Decoration: they are hidden from assistive tech. */
  participants?: AvatarProps[] | undefined;
  /** The count in words, such as "4 replies". Translate it in the app. */
  label: ReactNode;
  /** When the last reply came, such as "12:41 PM". */
  time?: ReactNode | undefined;
  /** The machine form of `time`. */
  dateTime?: string | undefined;
  /** The thread panel is open: sets `aria-expanded`. Leave undefined for a chip that is not a disclosure. */
  open?: boolean | undefined;
  /** The id of the thread panel, for `aria-controls`. */
  controls?: string | undefined;
  /** The pointer is heading for the chip, it rests on it or it has focus: load the replies now. */
  onPredict?: ((detail: PredictDetail) => void) | undefined;
}
/** The summary under a root message that opens its thread (`sd-thread-chip`). */
export function ThreadChip(props: ThreadChipProps): ReactElement;

export interface VoiceNoteProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** One 0 to 1 peak per bar, in time order. About 24 to 48 reads well. */
  peaks: readonly number[];
  /** The length of the note in seconds. */
  duration: number;
  /** Where playback is, in seconds. Default 0. The time shows elapsed once this is above 0 or while playing, else the duration. */
  position?: number | undefined;
  /** Whether the note is playing. Default false. */
  playing?: boolean | undefined;
  /** Playback speed. Default 1. The chip cycles 1, 1.5, 2. */
  speed?: 1 | 1.5 | 2 | undefined;
  /** The play or pause button was pressed, or Space on the waveform: the playing state to move to. */
  onPlayingChange?: ((playing: boolean) => void) | undefined;
  /** A click, drag, or arrow key on the waveform: the position to move to, in seconds. */
  onSeek?: ((position: number) => void) | undefined;
  /** The speed chip was pressed: the next speed. */
  onSpeedChange?: ((speed: 1 | 1.5 | 2) => void) | undefined;
  /** What an arrow key moves by, in seconds. Default 5. */
  seekStep?: number | undefined;
  /** The group's name. Default "Voice message". Translate the words in the app. */
  label?: string | undefined;
  /** The button's name while paused. Default "Play". */
  playLabel?: string | undefined;
  /** The button's name while playing. Default "Pause". */
  pauseLabel?: string | undefined;
  /** The waveform slider's name. Default "Seek". */
  seekLabel?: string | undefined;
  /** The speed chip's name, before the speed. Default "Playback speed". */
  speedLabel?: string | undefined;
}
/** A voice note in a message (`sd-voice`): play and pause, waveform, time and speed. Controlled; the app owns the audio. */
export function VoiceNote(props: VoiceNoteProps): ReactElement;
/** An event posted in a conversation, with the viewer's answer (`sd-event-card`). */

export interface EventCardAnswer {
  /** What `answer` and `onAnswerChange` carry. */
  value: string;
  label: ReactNode;
}
export interface EventCardProps extends Omit<ComponentProps<"article">, "title" | "children"> {
  /** The caps word in the head, such as "Event". Translate it in the app. */
  label: ReactNode;
  title: ReactNode;
  /** The date line, formatted by the app. */
  when?: ReactNode | undefined;
  /** The place line. */
  where?: ReactNode | undefined;
  /** Who is coming; the first four show as avatars. Decoration: they are hidden from assistive tech. */
  going?: AvatarProps[] | undefined;
  /** The mono count line, such as "5 going · 2 maybe". */
  count: ReactNode;
  /** The choices in order, such as Going, Maybe and Can't. */
  answers: EventCardAnswer[];
  /** The viewer's answer: its button is pressed, in success, with a check. */
  answer?: string | undefined;
  onAnswerChange?: ((value: string) => void) | undefined;
  /** The accessible name of the group of answers. */
  answerLabel: string;
  /** The words of "Add to calendar". Leave out to hide the action. */
  calendarLabel?: ReactNode | undefined;
  /** Makes the action a link (a download URL); else it is a button that calls `onCalendar`. */
  calendarHref?: string | undefined;
  onCalendar?: MouseEventHandler<HTMLElement> | undefined;
}
/** An event posted in a conversation, with the viewer's answer (`sd-event-card`). */
export function EventCard(props: EventCardProps): ReactElement;

export interface TaskListItem {
  id: string;
  label: ReactNode;
  checked?: boolean | undefined;
  /** Who ticked it: the name, and `who` as a CSS color (the person's `--who`). */
  by?: { name: string; who?: string | undefined } | undefined;
}
export interface TaskListProps extends Omit<ComponentProps<"section">, "title" | "children"> {
  /** The caps word in the head, such as "Checklist". Translate it in the app. */
  label: ReactNode;
  title: ReactNode;
  items: TaskListItem[];
  /** Called when a checkbox changes. Without it the boxes are read-only. */
  onCheckedChange?: ((id: string, checked: boolean) => void) | undefined;
  /** The accessible name of the progress bar, such as "Done". */
  progressLabel: string;
  /** Replaces the mono "done/total" count. */
  count?: ReactNode | undefined;
  /** The words of the Add item row. Leave out to hide it. */
  addLabel?: ReactNode | undefined;
  onAdd?: MouseEventHandler<HTMLButtonElement> | undefined;
}
/** A checklist posted in a message, with its progress and who ticked each item (`sd-tasklist`). */
export function TaskList(props: TaskListProps): ReactElement;

export interface AckBarMember {
  id: string;
  acknowledged?: boolean | undefined;
}
export interface AckBarProps extends Omit<ComponentProps<"div">, "children"> {
  /** Everyone the announce reached. One square each; the n/m count follows. */
  members: AckBarMember[];
  /** Whether the reader has answered. The button then reads as done and cannot be pressed. */
  acknowledged?: boolean | undefined;
  onAcknowledge?: MouseEventHandler<HTMLButtonElement> | undefined;
  /** The button's words, such as "Got it". Translate it in the app. */
  label: ReactNode;
  /** The button's words once answered. Defaults to `label`. */
  doneLabel?: ReactNode | undefined;
  /** The accessible name of the squares, such as "Acknowledged". The count is appended. */
  summaryLabel: string;
  /** Whoever has not answered, with `who` as a CSS color. Pass it only to the announcer. */
  waiting?: { name: string; who?: string | undefined }[] | undefined;
  /** The words before the names, such as "Waiting on". */
  waitingLabel?: string | undefined;
  /** Set `false` for the announcer: no button, only the squares, the count and `waiting`. Defaults to `true`. */
  showAction?: boolean | undefined;
}
/** The "Got it" row under an announced message: a button, a square per member and the n/m count (`sd-ack`). */
export function AckBar(props: AckBarProps): ReactElement;

export interface CardProps extends Omit<ComponentProps<"article">, "ref"> {
  tone?: Tone | undefined;
  /** Makes the whole card a link. */
  href?: string | undefined;
  ref?: Ref<HTMLElement> | undefined;
}
export function Card(props: CardProps): ReactElement;
export function CardHeader(props: ComponentProps<"header">): ReactElement;
export function CardBody(props: ComponentProps<"div">): ReactElement;
export function CardFooter(props: ComponentProps<"footer">): ReactElement;

export interface PanelProps extends ComponentProps<"section"> {
  /** "wide" caps at 1024px, "fluid" does not cap. Default 560px. */
  width?: "wide" | "fluid" | undefined;
}
export function Panel(props: PanelProps): ReactElement;
export function PanelTitle(props: ComponentProps<"h3">): ReactElement;
export function PanelDescription(props: ComponentProps<"p">): ReactElement;

export interface EmptyStateProps extends Omit<ComponentProps<"div">, "title"> {
  title?: ReactNode | undefined;
  action?: ReactNode | undefined;
}
export function EmptyState(props: EmptyStateProps): ReactElement;

export interface TableProps extends ComponentProps<"table"> {
  compact?: boolean | undefined;
  hover?: boolean | undefined;
  /** On the scroll wrapper. `className` and `ref` reach the table. */
  wrapClassName?: string | undefined;
}
export function Table(props: TableProps): ReactElement;
export function TableCaption(props: ComponentProps<"caption">): ReactElement;
export function TableHead(props: ComponentProps<"thead">): ReactElement;
export function TableBody(props: ComponentProps<"tbody">): ReactElement;
export function TableFoot(props: ComponentProps<"tfoot">): ReactElement;
export interface TableRowProps extends ComponentProps<"tr"> {
  /** Sets `aria-selected`. Pass `false`, not nothing, on the rows that can be selected. */
  selected?: boolean | undefined;
}
export function TableRow(props: TableRowProps): ReactElement;
export interface TableHeaderProps extends Omit<ComponentProps<"th">, "scope"> {
  numeric?: boolean | undefined;
  /** The arrow to draw. Giving it, or `onSort`, makes the header sortable. */
  sort?: "ascending" | "descending" | "none" | undefined;
  sortable?: boolean | undefined;
  /** Called on click, Enter or Space. Makes the header focusable. */
  onSort?: ((event: SyntheticEvent<HTMLTableCellElement>) => void) | undefined;
}
export function TableHeader(props: TableHeaderProps): ReactElement;
export interface TableCellProps extends ComponentProps<"td"> {
  numeric?: boolean | undefined;
}
export function TableCell(props: TableCellProps): ReactElement;

export type WeightedBarState = "drafted" | "current" | "planned";
export interface WeightedBarSegment {
  /** Its share of the bar. Any positive number, in the same unit as every other weight and the goal. */
  weight: number;
  state: WeightedBarState;
  /** Shown as a tooltip on the segment. */
  label?: string | undefined;
  key?: string | undefined;
}
export interface WeightedBarProps extends Omit<ComponentProps<"div">, "children" | "role" | "aria-label"> {
  /** The bar's accessible name. Say the numbers: the segments are not read. */
  label: string;
  segments: WeightedBarSegment[];
  /** In the weights' unit. What the segments leave of it is a trailing open segment; past it there is none. */
  goal?: number | undefined;
}
/** A bar of segments sized by weight toward a goal, such as drafted, current and planned words. */
export function WeightedBar(props: WeightedBarProps): ReactElement;

/* ---- Dialog and sheet -------------------------------------------------- */

/**
 * A dialog opens with focus on the element inside it that has `data-autofocus`, every time it opens,
 * whether it mounts open, opens later or remounts under `unmountOnClose`. Mark one element: with several,
 * which one wins is not defined. `Button`, `IconButton`, `Input`, `Textarea`, `Select`, `Checkbox`,
 * `Switch` and `Combobox` take `autoFocus` and add `data-autofocus` for you. A native `autoFocus` field of
 * your own gets focus when it mounts with the dialog open, including each time `unmountOnClose` mounts it
 * again; in a dialog that stays mounted and opens later, write `data-autofocus` on it.
 * With neither, the browser focuses the first focusable element.
 */
export interface DialogProps extends Omit<ComponentProps<"dialog">, "open"> {
  /** Controlled. Leave out to let the dialog keep its own state. */
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  /** Called when the dialog closes (Escape, backdrop, a close button) or a trigger opens it. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** A button that opens the dialog; rendered before it. */
  trigger?: ReactElement<{ onClick?: MouseEventHandler<HTMLElement> | undefined }> | undefined;
  size?: "sm" | "md" | "lg" | undefined;
  /** Pins the dialog to an edge as a sheet: the right, the left or the bottom. */
  side?: "left" | "right" | "bottom" | undefined;
  /** Fills the viewport on narrow screens (under 48rem) with safe-area padding and a scrolling body. */
  mobileFull?: boolean | undefined;
  /** Escape and the backdrop do not close it. Shorthand for `closeOnEscape={false}` and `closeOnBackdrop={false}`; either of those, set to true, turns its own way back on. */
  static?: boolean | undefined;
  /** Whether Escape closes it. Default true, or false with `static`. */
  closeOnEscape?: boolean | undefined;
  /** Whether a click on the backdrop closes it. Default true, or false with `static`. */
  closeOnBackdrop?: boolean | undefined;
  /**
   * Render the children only while the dialog is open, and drop them once it
   * has faded out, so state inside is reset and nothing is mounted while it is
   * closed. Default false: the children stay mounted.
   */
  unmountOnClose?: boolean | undefined;
}
export function Dialog(props: DialogProps): ReactElement;
export interface SheetProps extends Omit<DialogProps, "side" | "size"> {
  side?: "left" | "right" | "bottom" | undefined;
}
export function Sheet(props: SheetProps): ReactElement;
export interface DialogHeaderProps extends ComponentProps<"header"> {
  /** The element the title is. Default `h2`, so a screen reader finds the dialog's heading; pick the level that fits the page, or `span` for no heading. It looks the same whichever. */
  as?: "h1" | "h2" | "h3" | "h4" | "h5" | "h6" | "p" | "div" | "span" | undefined;
  /** The × button. Default true. */
  closeButton?: boolean | undefined;
  /** The × button's accessible name, such as "Close inspector". Default "Close". */
  closeLabel?: string | undefined;
}
/** The title row; its text names the dialog and is its heading. With no header, name the dialog with `aria-label` or `aria-labelledby` on it. */
export function DialogHeader(props: DialogHeaderProps): ReactElement;
export function DialogBody(props: ComponentProps<"div">): ReactElement;
export function DialogFooter(props: ComponentProps<"footer">): ReactElement;
/** Makes the one child button close the dialog around it. */
export function DialogClose(props: { children: ReactElement<{ onClick?: MouseEventHandler<HTMLElement> | undefined }> }): ReactElement;

/* ---- Mobile navigation, stepper bar and picker grid -------------------- */

export interface BottomNavProps extends Omit<ComponentProps<"nav">, "aria-label"> {
  /** The navigation bar's accessible name. */
  label?: string | undefined;
}
/** Primary bottom navigation bar for phones; hides automatically when the virtual keyboard is open. */
export function BottomNav(props: BottomNavProps): ReactElement;
export interface BottomNavItemProps extends Omit<HTMLAttributes<HTMLElement>, "onClick"> {
  /** Marks the current destination (`aria-current="page"` when true). */
  current?: boolean | "page" | "step" | "location" | "date" | "time" | "true" | undefined;
  pressed?: boolean | undefined;
  /** Renders a link when given, a button otherwise. */
  href?: string | undefined;
  type?: "button" | "submit" | "reset" | undefined;
  disabled?: boolean | undefined;
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  ref?: Ref<HTMLElement> | undefined;
}
export function BottomNavItem(props: BottomNavItemProps): ReactElement;

export interface StepBarProps extends Omit<ComponentProps<"nav">, "aria-label"> {
  /** The stepper bar's accessible name. */
  label?: string | undefined;
  /** Dock position; `bottom` uses the top edge shadow and bottom safe-area inset. Default `top`. */
  position?: "top" | "bottom" | undefined;
}
/** Compact previous / current / next navigation bar for chapters, scenes or sections. */
export function StepBar(props: StepBarProps): ReactElement;
export interface StepButtonProps extends Omit<ComponentProps<"button">, "aria-label"> {
  /** The button's accessible name, such as "Previous chapter". */
  label: string;
}
export function StepButton(props: StepButtonProps): ReactElement;
export interface StepTriggerProps extends ComponentProps<"button"> {
  /** Optional secondary line under the title (such as chapter count or word count). */
  meta?: ReactNode | undefined;
}
export function StepTrigger(props: StepTriggerProps): ReactElement;

export interface PickerGridProps extends Omit<ComponentProps<"div">, "role" | "aria-label"> {
  /** The picker group's accessible name. */
  label?: string | undefined;
}
/** Crisp grid of numbered chapter, section or page choices. */
export function PickerGrid(props: PickerGridProps): ReactElement;
export interface PickerCellProps extends Omit<HTMLAttributes<HTMLElement>, "onClick"> {
  current?: boolean | undefined;
  pressed?: boolean | undefined;
  /** Renders a link when given, a button otherwise. */
  href?: string | undefined;
  type?: "button" | "submit" | "reset" | undefined;
  disabled?: boolean | undefined;
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  ref?: Ref<HTMLElement> | undefined;
}
export function PickerCell(props: PickerCellProps): ReactElement;

/* ---- Popover and menu -------------------------------------------------- */

export interface PopoverProps {
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  children: ReactNode;
}
export function Popover(props: PopoverProps): ReactElement;
/** The one child (a button) opens and closes the panel and gets `aria-expanded`. */
export function PopoverTrigger(props: { children: ReactElement; haspopup?: "menu" | "dialog" | "listbox" | "tree" | "grid" | undefined }): ReactElement;
export interface PopoverContentProps extends ComponentProps<"div"> {
  side?: "top" | "bottom" | "left" | "right" | undefined;
  align?: "start" | "center" | "end" | undefined;
  /**
   * Opens the panel beside this instead of the trigger, which it wins over: a `{ x, y }` point (the
   * panel's corner sits 2px up and left of it, as for a context menu at the pointer, and where it flips or shifts at an edge it
   * still contains the point), a rect, or an element or object with `getBoundingClientRect`. A panel with no trigger and no anchor is left where the browser puts a popover.
   */
  anchor?: PlaceAnchor | undefined;
  /** Adds padding for prose. */
  pad?: boolean | undefined;
  /** Selector of the element to focus when it opens. */
  initialFocus?: string | undefined;
}
export function PopoverContent(props: PopoverContentProps): ReactElement;

export const Menu: typeof Popover;
export function MenuTrigger(props: { children: ReactElement }): ReactElement;
export interface MenuContentProps extends Omit<PopoverContentProps, "initialFocus"> {
  /** The menu's accessible name. */
  label?: string | undefined;
}
export function MenuContent(props: MenuContentProps): ReactElement;
export interface MenuItemProps extends ComponentProps<"button"> {
  tone?: Tone | undefined;
  disabled?: boolean | undefined;
  /** Shortcut text at the end of the row. */
  hint?: ReactNode | undefined;
  /** Called when chosen. `preventDefault()` keeps the menu open. */
  onSelect?: ((event: MouseEvent<HTMLButtonElement>) => void) | undefined;
}
export function MenuItem(props: MenuItemProps): ReactElement;
export interface MenuItemCheckboxProps extends Omit<MenuItemProps, "role" | "aria-checked"> {
  checked: boolean;
  onCheckedChange?: ((checked: boolean) => void) | undefined;
}
/** An item that is on or off. Choosing it leaves the menu open, so several can be set in a row. */
export function MenuItemCheckbox(props: MenuItemCheckboxProps): ReactElement;
export interface MenuRadioGroupProps extends Omit<ComponentProps<"div">, "role" | "aria-label" | "defaultValue"> {
  /** The group's accessible name. */
  label: string;
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string) => void) | undefined;
}
export function MenuRadioGroup(props: MenuRadioGroupProps): ReactElement;
export interface MenuItemRadioProps extends Omit<MenuItemProps, "role" | "aria-checked"> {
  value: string;
}
/** One choice of a `MenuRadioGroup`. Choosing it checks it and closes the menu. */
export function MenuItemRadio(props: MenuItemRadioProps): ReactElement;
export function MenuLabel(props: ComponentProps<"div">): ReactElement;
export function MenuSeparator(props: ComponentProps<"hr">): ReactElement;

/* ---- Radio group and segmented control ---------------------------------- */

export interface RadioGroupProps extends Omit<ComponentProps<"div">, "role" | "aria-label" | "defaultValue" | "onChange"> {
  /** The group's accessible name. */
  label: string;
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** Submits the choice with a form. Generated when left out. */
  name?: string | undefined;
  disabled?: boolean | undefined;
}
export function RadioGroup(props: RadioGroupProps): ReactElement;
export interface RadioProps extends Omit<ComponentProps<"input">, "type" | "value" | "name" | "checked" | "defaultChecked" | "autoFocus" | "onChange" | "className" | "children"> {
  value: string;
  label: ReactNode;
  description?: ReactNode | undefined;
  /** On the label; `ref` and the other props reach the input. */
  className?: string | undefined;
}
/** One radio with its label. Arrows move and choose, and the group has one tab stop. */
export function Radio(props: RadioProps): ReactElement;
export interface SegmentedControlProps extends RadioGroupProps {
  /** Shrinks the bar to its content. */
  inline?: boolean | undefined;
  /** Lets the segments flow onto more rows in a narrow container. */
  wrap?: boolean | undefined;
  size?: "sm" | undefined;
}
export function SegmentedControl(props: SegmentedControlProps): ReactElement;
export interface SegmentProps extends Omit<ComponentProps<"input">, "type" | "value" | "name" | "checked" | "defaultChecked" | "autoFocus" | "onChange" | "children"> {
  value: string;
  /** The segment's label. */
  children: ReactNode;
}
export function Segment(props: SegmentProps): ReactElement;

/* ---- Tooltip, tabs, toast ---------------------------------------------- */

export interface TooltipProps {
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right" | undefined;
  /**
   * Milliseconds the pointer must rest on the trigger before the tip shows. Focus shows it at once unless that wait is
   * still running on the trigger, so Tab does and a mouse press that focuses the trigger (or the input a click focuses)
   * does not. A touch tap shows it as the finger lifts, whatever the delay, and it stays until the trigger blurs or a
   * press lands elsewhere. Default 0. A different trigger the pointer reaches while a tip is open, or within 300 ms of
   * one closing, shows its tip at once, whatever its delay. With a delay, the trigger is a prediction target: when the
   * pointer's path foretold it, the delay counts from that moment, so the tip shows sooner, never before the pointer arrives.
   */
  delay?: number | undefined;
  /**
   * Milliseconds the tip stays after the pointer leaves the trigger. The tip also takes the pointer, so it can be
   * reached and read, and it closes that long after the pointer leaves the tip. Coming back to the trigger keeps it.
   * Escape, blur and a press elsewhere close it at once. Default 0: the tip goes as the pointer leaves and takes no pointer.
   * Over an open modal `Dialog` the tip is inert, as a toast is: it lingers, but the pointer cannot reach it.
   */
  closeDelay?: number | undefined;
  /** Added to the tip's `sd-tooltip` class. */
  className?: string | undefined;
  /** Called when the tip shows or hides, with the new state. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The one element the tooltip describes. */
  children: ReactElement;
}
/** One tip is open at a time on the page: showing a tip closes the one that was open. */
export function Tooltip(props: TooltipProps): ReactElement;

export interface RelativeTimeProps extends Omit<ComponentProps<"time">, "children" | "dateTime"> {
  /** The moment shown. An invalid value renders an empty `<time>`. */
  date: Date | number | string;
  locale?: string | undefined;
  /** Default "narrow". */
  formatStyle?: "long" | "short" | "narrow" | undefined;
  /** Refresh every 30 seconds while the page is visible. Default true. */
  live?: boolean | undefined;
}
/** "3m ago" in a focusable `<time>`; hover and focus show the exact local and UTC time in a `Tooltip`. */
export function RelativeTime(props: RelativeTimeProps): ReactElement;

type TabsBase = Omit<ComponentProps<"div">, "defaultValue" | "onChange">;
export type TabsProps = TabsBase &
  (
    | { value: string; defaultValue?: undefined; onValueChange: (value: string) => void }
    | { value?: undefined; defaultValue: string; onValueChange?: ((value: string) => void) | undefined }
  );
export function Tabs(props: TabsProps): ReactElement;
export interface TabListProps extends Omit<ComponentProps<"div">, "aria-label"> {
  /** The tab list's accessible name. */
  label: string;
}
export function TabList(props: TabListProps): ReactElement;
export interface TabProps extends Omit<ComponentProps<"button">, "value"> {
  value: string;
}
export function Tab(props: TabProps): ReactElement;
export interface TabPanelProps extends Omit<ComponentProps<"div">, "value"> {
  value: string;
}
export function TabPanel(props: TabPanelProps): ReactElement;

export interface ToastOptions {
  tone?: Tone | undefined;
  /** Milliseconds on screen, 0 to stay until dismissed. Default is the provider's `timeout`. */
  timeout?: number | undefined;
  /** A button on the toast. Over a modal dialog it cannot be clicked or reached by keyboard, because the page behind a modal is inert. */
  action?: { label: string; onClick?: (() => void) | undefined } | undefined;
}
/** Shows a toast and returns a function that dismisses it. */
export type ToastFunction = (message: ReactNode, options?: ToastOptions) => () => void;
export function ToastProvider(props: { /** Default milliseconds on screen. Default 2400. */ timeout?: number | undefined; children?: ReactNode | undefined }): ReactElement;
export function useToast(): ToastFunction;

/* ---- App shell --------------------------------------------------------- */

export interface AppShellProps extends ComponentProps<"div"> {
  sidebar?: "pinned" | "collapsed" | undefined;
  defaultSidebar?: "pinned" | "collapsed" | undefined;
  onSidebarChange?: ((sidebar: "pinned" | "collapsed") => void) | undefined;
  /** The right panel. */
  aside?: boolean | undefined;
  defaultAside?: boolean | undefined;
  onAsideChange?: ((open: boolean) => void) | undefined;
  /** The phone drawer. */
  drawer?: boolean | undefined;
  defaultDrawer?: boolean | undefined;
  onDrawerChange?: ((open: boolean) => void) | undefined;
  /** The current rail section, matched by `RailItem` and `SidebarPanel` `section`. */
  section?: string | undefined;
  defaultSection?: string | undefined;
  onSectionChange?: ((section: string) => void) | undefined;
}
/** Renders the shell and owns its state. Must wrap every other shell part. */
export function AppShell(props: AppShellProps): ReactElement;

export interface ShellState {
  collapsed: boolean;
  asideOpen: boolean;
  drawerOpen: boolean;
  /** The sidebar is peeking over the page because a section was picked while it was collapsed. */
  peek: boolean;
  section: string | undefined;
  /** Collapses or pins the sidebar; on phones it closes the drawer. */
  toggleSidebar: () => void;
  setAside: (open: boolean) => void;
  setDrawer: (open: boolean) => void;
  selectSection: (section: string) => void;
  /** Closes the peek, the drawer and a floating right panel; true when one was open. */
  closeOverlays: () => boolean;
}
export function useShell(): ShellState;

export interface ShellToggleProps extends ComponentProps<"button"> {
  target: "sidebar" | "aside" | "drawer";
  /** The sidebar button's accessible name while the sidebar is collapsed. Default "Pin sidebar open". An `aria-label` you pass replaces both names. */
  pinLabel?: string | undefined;
  /** The sidebar button's accessible name while the sidebar is open. Default "Collapse sidebar". */
  collapseLabel?: string | undefined;
}
/** A button that toggles part of the shell and keeps `aria-expanded` current. */
export function ShellToggle(props: ShellToggleProps): ReactElement;

export interface TitlebarProps extends ComponentProps<"div"> {
  desktopOnly?: boolean | undefined;
}
export function Titlebar(props: TitlebarProps): ReactElement;
export function TitlebarStart(props: ComponentProps<"div">): ReactElement;
export function TitlebarBrand(props: ComponentProps<"span">): ReactElement;
export function TitlebarNav(props: ComponentProps<"div">): ReactElement;
export function TitlebarEnd(props: ComponentProps<"div">): ReactElement;
export function TitlebarMetric(props: ComponentProps<"span">): ReactElement;
export interface TitlebarTelemetryProps extends Omit<ComponentProps<"div">, "children"> {
  command?: string | undefined;
  stats?: TelemetryStats | undefined;
  label?: string | undefined;
}
export function TitlebarTelemetry(props: TitlebarTelemetryProps): ReactElement;
export interface WindowControlsProps extends Omit<ComponentProps<"div">, "children"> {
  onAction?: ((action: "minimize" | "maximize" | "close") => void) | undefined;
  minimizeLabel?: string | undefined;
  maximizeLabel?: string | undefined;
  restoreLabel?: string | undefined;
  closeLabel?: string | undefined;
}
export function WindowControls(props: WindowControlsProps): ReactElement;

export function ShellTopbar(props: ComponentProps<"header">): ReactElement;
export function Rail(props: ComponentProps<"nav">): ReactElement;
export function RailHome(props: ComponentProps<"a">): ReactElement;
export function RailList(props: ComponentProps<"div">): ReactElement;
export function RailTools(props: ComponentProps<"div">): ReactElement;
export function RailSeparator(props: ComponentProps<"div">): ReactElement;
export interface RailEntryProps extends Omit<HTMLAttributes<HTMLElement>, "onClick"> {
  /** Picking it shows the `SidebarPanel` with the same `section`. */
  section?: string | undefined;
  /** Marks it as the current page instead of the current section. */
  current?: boolean | undefined;
  unread?: boolean | undefined;
  pending?: boolean | undefined;
  /** The place cannot be reached: a danger ring and corner mark around a dimmed tile. */
  unreachable?: boolean | undefined;
  /** A link when given, a button otherwise. */
  href?: string | undefined;
  onClick?: MouseEventHandler<HTMLElement> | undefined;
  ref?: Ref<HTMLElement> | undefined;
}
export function RailItem(props: RailEntryProps): ReactElement;
export function RailTile(props: RailEntryProps): ReactElement;
export function Sidebar(props: ComponentProps<"aside">): ReactElement;
export interface SidebarPanelProps extends ComponentProps<"div"> {
  /** Shown only while this rail section is current. */
  section?: string | undefined;
}
export function SidebarPanel(props: SidebarPanelProps): ReactElement;
export function SidebarHead(props: ComponentProps<"div">): ReactElement;
export function SidebarTitle(props: ComponentProps<"span">): ReactElement;
export function SidebarBody(props: ComponentProps<"nav">): ReactElement;
export interface SidebarGroupProps extends Omit<ComponentProps<"details">, "open" | "title"> {
  title: ReactNode;
  open?: boolean | undefined;
  /** Default true. */
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}
export function SidebarGroup(props: SidebarGroupProps): ReactElement;
export interface SidebarLinkProps extends ComponentProps<"a"> {
  current?: boolean | undefined;
}
export function SidebarLink(props: SidebarLinkProps): ReactElement;
export interface ShellMainProps extends ComponentProps<"main"> {
  /** Where the page sits in the main area: `full` fills it (the default); `start` and `center` hold it to `--shell-measure`. */
  align?: "full" | "start" | "center" | undefined;
}
export function ShellMain(props: ShellMainProps): ReactElement;
export function ShellHeader(props: ComponentProps<"div">): ReactElement;
export function ShellBar(props: ComponentProps<"header">): ReactElement;
export function ShellContent(props: ComponentProps<"div">): ReactElement;
export function ShellDock(props: ComponentProps<"div">): ReactElement;
export function ShellAside(props: ComponentProps<"aside">): ReactElement;
/** The optional bottom bar in cells. Use StatusSegment for each direct child. */
export function Statusbar(props: ComponentProps<"footer">): ReactElement;
/** The cell as wide as the rail, content centered: one icon button or mark. */
export interface ShellUserProps extends ComponentProps<"div"> {
  /** Show the one menu button (`sd-shell-user-more`) in place of the actions. The cell also folds by itself when it is narrow. */
  folded?: boolean | undefined;
}
/** The signed-in user's cell under the rail and the sidebar. */
export function ShellUser(props: ShellUserProps): ReactElement;
/** The user's name: a button when it has an `onClick` or a `popoverTarget`, text otherwise. */
export function ShellUserName(props: ComponentProps<"button">): ReactElement;
export function ShellUserActions(props: ComponentProps<"div">): ReactElement;
export function StatusbarRail(props: ComponentProps<"div">): ReactElement;
/** The group at the left, after the rail cell. Holds `StatusSegment`s. */
export function StatusbarStart(props: ComponentProps<"div">): ReactElement;
/** The group at the right. Holds `StatusSegment`s. */
export function StatusbarEnd(props: ComponentProps<"div">): ReactElement;
/** A number in the text color beside its muted label, inside a `StatusSegment`. */
export function StatusbarValue(props: ComponentProps<"span">): ReactElement;

/* ---- Toolbar, manuscript, status segments ------------------------------ */

export interface ToolbarProps extends Omit<ComponentProps<"div">, "role" | "aria-label" | "aria-orientation" | "tabIndex"> {
  /** The toolbar's accessible name. */
  label: string;
}
/** One tab stop for the row; arrows, Home and End move between its buttons. */
export function Toolbar(props: ToolbarProps): ReactElement;
export interface ToolbarGroupProps extends Omit<ComponentProps<"div">, "role" | "aria-label"> {
  /** The group's accessible name. */
  label?: string | undefined;
}
export function ToolbarGroup(props: ToolbarGroupProps): ReactElement;
export function ToolbarSeparator(props: ComponentProps<"span">): ReactElement;
type ToolbarToggle =
  | { pressed: boolean; onPressedChange: (pressed: boolean) => void }
  | { pressed?: undefined; onPressedChange?: undefined };
export type ToolbarButtonProps = Omit<ComponentProps<"button">, "aria-label" | "aria-pressed"> &
  ToolbarToggle & {
    /** Makes it a square icon button and names it. Leave out for a text button. */
    label?: string | undefined;
    variant?: ButtonVariant | undefined;
  };
/** A button in the row. `pressed` makes it a toggle; `onPressedChange` hears the next value. */
export function ToolbarButton(props: ToolbarButtonProps): ReactElement;
export interface ToolbarMoreProps {
  /** The trigger's accessible name. Default "More". */
  label?: string | undefined;
  /** The trigger's content. Default "…". */
  icon?: ReactNode | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** `MenuItem`, `MenuItemCheckbox` and the rest of the menu parts. */
  children: ReactNode;
}
/** The overflow menu: a trigger in the row and the actions you folded away. */
export function ToolbarMore(props: ToolbarMoreProps): ReactElement;

export interface ManuscriptProps extends ComponentProps<"article"> {
  /** The page width, any CSS length. Default 40rem, about 66 characters. */
  measure?: string | undefined;
  /** "reading" sets the page in the reading serif (Literata); "mono" in Source Code Pro. */
  face?: "reading" | "mono" | undefined;
  /** On the scroller around the page. `className` and `ref` reach the page. */
  wrapClassName?: string | undefined;
  /** The scroller element (`overflow: auto`), for scroll position and typewriter scrolling. `ref` reaches the page. */
  wrapRef?: Ref<HTMLDivElement> | undefined;
}
/** The writing surface: a scroller on the canvas holding one page at a reading measure. */
export function Manuscript(props: ManuscriptProps): ReactElement;
interface StatusSegmentBase extends Omit<ComponentProps<"button">, "type" | "disabled"> {
  /** A colored dot before the text. */
  tone?: Tone | undefined;
  /** Pushes the segment to the far side. */
  end?: boolean | undefined;
  /** Makes it a toggle button. */
  pressed?: boolean | undefined;
  /** Renders a link. */
  href?: string | undefined;
}
export type StatusSegmentProps =
  | (StatusSegmentBase & { href?: undefined; disabled?: boolean | undefined } & ({ onClick: MouseEventHandler<HTMLButtonElement> } | { pressed: boolean }))
  | (StatusSegmentBase & { disabled?: never | undefined });
/** A status bar cell. Use `onClick` or `pressed` for a button and `href` for a link. */
export function StatusSegment(props: StatusSegmentProps): ReactElement;

/* ---- Marks and hover card ---------------------------------------------- */

export type MarkKind = "comment" | "insert" | "delete" | "mention" | "entity" | "find" | "check";
export interface MarkProps extends ComponentProps<"span"> {
  kind: MarkKind;
  /** The open comment, or the current find or check match: sets `aria-current`. A comment takes the accent; a find or check match adds an outline and a heavier line. */
  active?: boolean | undefined;
  /** A settled comment: the fill goes and the underline dots. */
  resolved?: boolean | undefined;
  /** A mention's color, any CSS color or `var(--sd-success)`. Default is the `extra` role. */
  who?: string | undefined;
  /** Renders a link. */
  href?: string | undefined;
}
/** A span of text something is attached to. `onClick` without `href` makes it a button. */
export function Mark(props: MarkProps): ReactElement;

export interface SpoilerProps extends Omit<ComponentProps<"span">, "aria-label" | "aria-expanded"> {
  /** Controlled: whether the text shows. */
  open?: boolean | undefined;
  /** Uncontrolled start state. Default false. */
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The button's name while closed. Default "Spoiler". */
  label?: string | undefined;
}
/** Inline text behind a solid block until clicked, or Enter or Space. Plain inline children only. */
export function Spoiler(props: SpoilerProps): ReactElement;

export interface ContentWarningProps extends ComponentProps<"div"> {
  /** The chip on the cover, such as "CW · spiders". */
  label: ReactNode;
  /** Controlled: whether the media shows. */
  open?: boolean | undefined;
  /** Uncontrolled start state. Default false. */
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The toggle's name while closed. Default "Show". */
  showLabel?: ReactNode | undefined;
  /** The toggle's name while open. Default "Hide". */
  hideLabel?: ReactNode | undefined;
}
/** An image or attachment (an `sd-shot` or `sd-file`) behind a solid cover until the reader opens it, with a way to hide it again. */
export function ContentWarning(props: ContentWarningProps): ReactElement;

export interface GutterMarkerProps extends Omit<ComponentProps<"button">, "aria-label"> {
  /** A suggestion draws a dashed edge. Default "comment". */
  kind?: "comment" | "suggestion" | undefined;
  /** Shown when there are no children, such as the number of comments. */
  count?: number | undefined;
  /** The open one: sets `aria-current`. */
  active?: boolean | undefined;
  /** A settled one: drawn faint. */
  resolved?: boolean | undefined;
  /** The accessible name, such as "2 comments". */
  label: string;
}
/** A square in the margin beside a block for what is attached to the block as a whole. */
export function GutterMarker(props: GutterMarkerProps): ReactElement;

export interface GutterBlockProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** The element to render. Default `div`. */
  as?: ElementType | undefined;
  /** "start" puts the marker in the leading margin. Default is the trailing one. */
  side?: "start" | "end" | undefined;
  /** Props for the block's `GutterMarker`; none, no marker. */
  marker?: GutterMarkerProps | undefined;
  children?: ReactNode | undefined;
  ref?: Ref<HTMLElement> | undefined;
}
/** A block of a manuscript page that can carry a `GutterMarker`. */
export function GutterBlock(props: GutterBlockProps): ReactElement;

export interface HoverCardProps {
  /** What the card shows. */
  content: ReactNode;
  /** The card's accessible name. Default "Preview". */
  label?: string | undefined;
  side?: "top" | "bottom" | "left" | "right" | undefined;
  align?: "start" | "center" | "end" | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** Milliseconds the pointer rests on the trigger before it opens. Default 300. Focus opens it at once. */
  openDelay?: number | undefined;
  /** The pointer is heading for the trigger, rests on it or it has focus: load the card's data now. When the pointer's path foretold it, `openDelay` counts from that moment, so the card opens sooner, never before the pointer arrives. */
  onPredict?: ((detail: PredictDetail) => void) | undefined;
  /** Milliseconds after the pointer leaves the trigger and the card before it closes. Default 150. */
  closeDelay?: number | undefined;
  /** On the card. */
  className?: string | undefined;
  /** The one focusable element the card describes, usually a `Mark`. */
  children: ReactElement;
}
/** A preview beside its trigger on hover or focus; Escape closes it. */
export function HoverCard(props: HoverCardProps): ReactElement;

/** A rectangle in viewport coordinates, such as a `DOMRect` or what ProseMirror's `coordsAtPos` returns. */
export interface HoverCardRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}
/**
 * What a card sits beside: an element, anything with `getBoundingClientRect`, a rect, or a function that returns a rect
 * (measured again when the page scrolls or resizes). The card opens in the anchor's `ownerDocument`, so an element in a
 * window opened with `window.open` gets its card in that window; a rect or function opens it in this window, and an
 * object with `getBoundingClientRect` can name its window's document as `ownerDocument`.
 */
export type HoverCardAnchor = HoverCardRect | { getBoundingClientRect(): HoverCardRect; ownerDocument?: Document | undefined } | (() => HoverCardRect);
export interface HoverCardShowOptions {
  /** The card's accessible name. Default "Preview". */
  label?: string | undefined;
  /** Default "bottom". The card flips to the other side at the viewport edge. */
  side?: "top" | "bottom" | "left" | "right" | undefined;
  /** Default "start". */
  align?: "start" | "center" | "end" | undefined;
}
export interface HoverCardHandle {
  /** Opens the card at once beside `anchor`, or moves an open one: a second call replaces what it shows. */
  show(anchor: HoverCardAnchor, content: ReactNode, options?: HoverCardShowOptions): void;
  /** Closes the card after `closeDelay`, unless the pointer moves onto it first; `immediate` closes it now. */
  hide(options?: { immediate?: boolean | undefined }): void;
  /** The card's id, for the trigger's `aria-describedby` while it is open. */
  readonly id: string;
  readonly open: boolean;
}
export interface HoverCardHostProps {
  /** Milliseconds after `hide()` or after the pointer leaves the card before it closes. Default 150. */
  closeDelay?: number | undefined;
  /** On the card. */
  className?: string | undefined;
  /** Called when the card opens and when it closes, whoever closed it: `hide`, Escape, or the pointer leaving the card. */
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** The handle: `show(anchor, content)` and `hide()`. */
  ref?: Ref<HoverCardHandle> | undefined;
}
/**
 * The hover card for a trigger React does not render, such as a ProseMirror decoration. Render it once and keep
 * a ref; the code that owns the trigger decides when to call `show` and `hide`. Like `HoverCard` it exists only
 * while open, closes on Escape, and lets the pointer move onto it.
 */
export function HoverCardHost(props: HoverCardHostProps): ReactElement | null;

/* ---- Document tree ----------------------------------------------------- */

export interface TreeMove {
  /** The item that was dragged, or moved with Alt+ArrowUp / Alt+ArrowDown. */
  id: string;
  /** The item it was dropped on, or the sibling it stepped past. */
  targetId: string;
  /** Before or after `targetId` as a sibling, or inside it as its child. */
  position: "before" | "after" | "inside";
}
export interface TreeProps extends Omit<ComponentProps<"ul">, "role" | "aria-label" | "tabIndex" | "children"> {
  /** The tree's accessible name. */
  label: string;
  /** The selected item's `id`; null for none. */
  selected?: string | null | undefined;
  defaultSelected?: string | null | undefined;
  onSelectedChange?: ((id: string) => void) | undefined;
  /** The `id`s of the open branches. */
  expanded?: string[] | undefined;
  defaultExpanded?: string[] | undefined;
  onExpandedChange?: ((expanded: string[]) => void) | undefined;
  /**
   * Reordering is reported, not done: reorder your own data in here. Giving it
   * makes items draggable and turns on Alt+ArrowUp and Alt+ArrowDown.
   */
  onMove?: ((move: TreeMove) => void) | undefined;
  children?: ReactNode | undefined;
}
/** One tab stop; arrows, Home and End move, Right and Left open and close, Enter selects. */
export function Tree(props: TreeProps): ReactElement;
export interface TreeAction {
  /** Names the action in the button's tooltip. */
  label: string;
  /** The whole tooltip. Default `${label} (${key})`. */
  title?: string | undefined;
  /** The key that runs it while the item has focus, a `KeyboardEvent.key` without modifiers, such as "F2" or "Delete". Unique in the item. */
  key: string;
  /** The glyph on the row's pointer button. */
  icon?: ReactNode | undefined;
  /** "danger" for an action that destroys something. */
  tone?: "danger" | undefined;
  onSelect: () => void;
}
export interface TreeItemProps extends Omit<ComponentProps<"li">, "id" | "role" | "children"> {
  /** Names the item in the tree's state and in `onMove`. Unique in the tree. */
  id: string;
  label: ReactNode;
  icon?: ReactNode | undefined;
  /** Small text at the end of the row, such as a count. */
  meta?: ReactNode | undefined;
  disabled?: boolean | undefined;
  /**
   * What can be done to the item. A treeitem cannot hold buttons, so each runs from its `key` while the item has focus
   * (listed in `aria-keyshortcuts`); the row's buttons are for the pointer and are hidden from assistive technology.
   * If an action removes the focused item, focus moves to the item nearest it.
   */
  actions?: readonly TreeAction[] | undefined;
  /** More `TreeItem`s: makes this a branch. */
  children?: ReactNode | undefined;
}
export function TreeItem(props: TreeItemProps): ReactElement;

/* ---- Resizable panel --------------------------------------------------- */

export interface ResizablePanelProps extends Omit<ComponentProps<"div">, "children"> {
  /** The edge that faces the neighbor and carries the handle: "end" for a panel on the left in left-to-right text, "start" for one on the right, "top" for a dock at the bottom. Default "end". */
  edge?: "start" | "end" | "top" | "bottom" | undefined;
  /** The size in pixels: the width for "start" and "end", the height for "top" and "bottom". Controlled. */
  size?: number | undefined;
  /** The size before anyone resizes it, when `size` is not given. Default 288. */
  defaultSize?: number | undefined;
  /** Called with each new size while the pointer drags or a key steps it, clamped to `minSize` and `maxSize`. */
  onSizeChange?: ((size: number) => void) | undefined;
  /** Default 160. */
  minSize?: number | undefined;
  /** Default 640. */
  maxSize?: number | undefined;
  /** The handle's accessible name. Default "Resize". */
  label?: string | undefined;
  /** Pixels per arrow key; Shift multiplies it by 4. Default 16. */
  step?: number | undefined;
  /** Props for the scrolling body the children sit in. Give it `tabIndex={0}` and a name when the content has nothing focusable, so the keyboard can scroll it. */
  bodyProps?: ComponentProps<"div"> | undefined;
  children?: ReactNode | undefined;
}
/** A panel with a drag handle on one edge: a focusable separator that arrows, Home and End also move. */
export function ResizablePanel(props: ResizablePanelProps): ReactElement;

/* ---- Combobox and command palette -------------------------------------- */

export interface ListItem {
  /** The id of the item: what the combobox hands to `onValueChange`, what the palette hands to `onSelect`. Unique in the list. */
  value: string;
  label: string;
  /** Extra text the default filter also matches. */
  keywords?: string | undefined;
  /** A label above the first item of each run with the same group. */
  group?: string | undefined;
  /** Text at the end of the row, such as a shortcut. */
  hint?: string | undefined;
  /** An element before the label, such as an avatar or a mark. The default filter does not read it. */
  leading?: ReactNode | undefined;
  /** Renders the option as a link. */
  href?: string | undefined;
  disabled?: boolean | undefined;
}
/** `false` shows the items as given, for results you fetched yourself; a function replaces the default match on label, keywords and value. */
export type ListFilter = false | ((item: ListItem, query: string) => boolean);

export interface ComboboxProps extends Omit<ComponentProps<"input">, "value" | "defaultValue" | "role" | "type" | "onChange"> {
  items: ListItem[];
  /** The chosen item's `value`; null for none. */
  value?: string | null | undefined;
  defaultValue?: string | null | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** The text in the box. Leave out and it follows the chosen item's label. */
  inputValue?: string | undefined;
  defaultInputValue?: string | undefined;
  onInputValueChange?: ((text: string) => void) | undefined;
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  filter?: ListFilter | undefined;
  /** Sets `aria-busy` on the list and shows `busyText` when there are no items. */
  busy?: boolean | undefined;
  /** Shown when nothing matches. Default "No matches". */
  emptyText?: string | undefined;
  /** Shown instead of `emptyText` while `busy` and there are no items. Default "Loading". */
  busyText?: string | undefined;
  /** The list's accessible name. Default "Suggestions". */
  listLabel?: string | undefined;
  /** Adds a hidden input carrying the chosen value to a form. */
  name?: string | undefined;
  onChange?: ComponentProps<"input">["onChange"] | undefined;
}
/** A searchable select: type to filter, arrows and Enter to choose, Escape to close. Use it inside `Field`. */
export function Combobox(props: ComboboxProps): ReactElement;

export interface CommandPaletteProps extends Omit<DialogProps, "open" | "defaultOpen" | "onOpenChange" | "trigger" | "size" | "side" | "static" | "closeOnEscape" | "closeOnBackdrop" | "children" | "onSelect"> {
  items: ListItem[];
  open?: boolean | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
  /** What has been typed. It is cleared when the palette closes. */
  query?: string | undefined;
  defaultQuery?: string | undefined;
  onQueryChange?: ((query: string) => void) | undefined;
  /** Called when an item is chosen; the palette closes after. A link follows its `href` unless you call `event.preventDefault()`, as a router does. */
  onSelect?: ((item: ListItem, event: MouseEvent<HTMLElement>) => void) | undefined;
  filter?: ListFilter | undefined;
  /** Sets `aria-busy` on the list and shows `busyText` when there are no items. */
  busy?: boolean | undefined;
  /** Shown when nothing matches. Default "No matches". */
  emptyText?: string | undefined;
  /** Shown instead of `emptyText` while `busy` and there are no items. Default "Loading". */
  busyText?: string | undefined;
  /** The palette's name and its search box's. Default "Search". */
  label?: string | undefined;
  placeholder?: string | undefined;
  /** At the start of the search box, such as `<Icon name="search" />`. */
  icon?: ReactNode | undefined;
  /** A key hint at the end of the search box, such as "Ctrl K". */
  kbd?: ReactNode | undefined;
  /** The list's accessible name. Default "Results". */
  listLabel?: string | undefined;
  /** A line under the list, such as the keys. */
  foot?: ReactNode | undefined;
}
/** A command palette: a search box over a filtered list, on a modal dialog. */
export function CommandPalette(props: CommandPaletteProps): ReactElement;

export interface JsonViewProps extends Omit<ComponentProps<"div">, "children"> {
  /** Any value. Circular references, functions, `undefined` and BigInt are shown as text. */
  data: unknown;
  /** Levels open at first and after Collapse all or Expand all remounts; the root is level 0. Default 2. */
  expandDepth?: number | undefined;
  /** The viewer's name, shown in its header and used as its accessible name. Default "JSON". */
  label?: string | undefined;
  /** Show the Copy JSON button. Default true. */
  copy?: boolean | undefined;
  expandLabel?: string | undefined;
  collapseLabel?: string | undefined;
  copyLabel?: string | undefined;
  /** Called with whether the clipboard accepted the JSON; show your own toast. */
  onCopied?: ((copied: boolean) => void) | undefined;
}
/** A read-only JSON tree on native <details> (`sd-json`), with arrow-key navigation and Copy JSON. */
export function JsonView(props: JsonViewProps): ReactElement;
