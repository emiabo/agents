# Output format

## Layout

Write the course to `~/Documents/TailoredCourses/<Course Title>/` (on Windows, the TailoredCourses folder inside the user's Documents folder) unless the learner names another place. The folder name is the course title, with characters that aren't safe in file names removed.

```
<Course Title>/
  index.html        title, outcome, outline, progress map
  01-<slug>.html    one page per module, numbered in main-line order
  s1-<slug>.html    side modules
  course.css
  course.js         progress map, completion toggle, previous/next links
  course-data.js    source of truth: outcome, knowledge edges, and the module graph
```

Plain HTML, CSS, and JavaScript with no build step. It must work when opened straight from disk (`file://`) with no network: no CDN imports and no web fonts fetched at runtime. If a widget truly needs a library, vendor a minified copy into the folder.

## course-data.js

Pages load it with a plain `<script>` tag (browsers block `fetch()` of local files under `file://`). It's also the record a later revision starts from, so keep the phase 1–2 findings in it.

```js
window.COURSE = {
  key: "Home Espresso",            // localStorage prefix; keep stable
  title: "Home Espresso",
  outcome: "After this course I can dial in a new bag of beans in under five shots.",
  motivation: "Bought a manual machine; shots are inconsistent and I can't tell why.",
  depth: "working",                // survey | working | deep
  created: "2026-12-28",
  edges: {                         // phase 2 findings
    known: ["Pour-over brewing and grind size basics"],
    shaky: [],
    new: ["Pressure profiling"]
  },
  parts: ["Fundamentals", "Dialing in"],
  order: ["extraction", "pressure"], // main-line reading order
  modules: [
    // id is stable: progress is keyed on it. col/row place the node on the map.
    { id: "extraction", num: "1", part: 0, col: 0, row: 0, file: "01-extraction.html",
      title: "What extraction means", goal: "Predict how grind, dose, and time change a shot's taste.", after: [] },
    { id: "lever-history", num: "S1", part: 0, col: 0.5, row: 1, side: true, rejoins: "pressure",
      file: "s1-lever-history.html", title: "Where the lever machine came from", goal: "…", after: ["extraction"] }
  ]
};
```

## Progress map

A horizontal line of nodes in a slim top bar (or a narrow sidebar on wide screens if the course is long), present on every page. Its job is to show where the learner left off.

- One node per module in main-line order; side modules and parallel branches leave the line below their parent and rejoin at `rejoins`.
- The current module's node fills as the reader scrolls through it. This is a reading indicator only.
- A module is marked complete only when the reader presses a "Mark complete" control at the end of the module. Completed nodes stay visually distinct; the control toggles.
- Hovering or focusing a node shows its title; clicking navigates.
- Store completion in `localStorage` under a key derived from the folder name and module `id`.

Keep it unobtrusive: small, low contrast until hovered, never covering text.

## Page design

- Comfortable reading measure (about 65–75 characters), generous line height, clear heading scale.
- Light and dark themes following `prefers-color-scheme`; slightly tinted backgrounds rather than neutral grays.
- Use a system font stack or another readable serif/sans pairing.
- Widgets sit in the text flow with a one-line caption saying what to try.
- End each module with previous/next links along the main line.
