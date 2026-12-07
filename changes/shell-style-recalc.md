### Fixed

- Shell: DOM inserts and removals anywhere under `.sd-shell` no longer
  recalculate the whole page's style. The grid now learns the shell's shape
  from self-collapsing tracks (a missing sidebar or status bar collapses its
  track on its own), and the remaining structure conditions are `data-has-*`
  attributes that `init()` and `AppShell` keep in step with the DOM, written
  only when a part is added or taken away. A shell rendered without either
  sets the attributes by hand (documented on `.sd-shell` in shell.css). On the
  issue's 2,700-element page, 200 insert/remove cycles under the shell went
  from 9–12 ms of style recalculation to about 0.1 ms.
