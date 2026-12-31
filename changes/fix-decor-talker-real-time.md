### Fixed
- A voice group's talker marker (`data-sd-talker`, `sd:talker`) now rises and
  clears on time down to 5 frames a second; before, each frame counted at most
  50 ms, so below 20 frames a second it lingered (a page stalled for 4 s moved
  it 50 ms; it now moves it 0.2 s).
