<!-- webwriter:metadata:start -->
# Advance Organizer (`@webwriter/advance-organizer@2.2.0`)
[License: MIT](LICENSE) · Version 2.2.0 · `npm install @webwriter/advance-organizer`

Create concept maps and mind maps that introduce topics and link concepts to learning content.
<!-- webwriter:metadata:end -->

<!-- webwriter:manual:start -->
Use `<webwriter-advance-organizer>` to introduce a topic before learners study it: a concept map or mind map of the main concepts, with labeled arrows that name how they relate. Readers open a concept that has a page to read a short explanation, then return to the map. Pages are optional: concepts without one have no badge and cannot be opened.

### Layout

- The widget is as wide as its column and 360 to 600 px tall (less on narrow screens). It fits the map into that box with 32 px padding at no more than 100 % zoom, so a larger map appears smaller: in a 760 px wide column, a map up to about 700 × 500 px appears at full size, and one 900 px wide at about 77 %, its 16 px labels looking like 12 px (readers can zoom in). A map's size runs from the outer edges of its outermost shapes.
- Leave at least 60 px between shapes, and about 120 px where a labeled edge runs between them.

### Reading, printing and editing

- A concept with a page shows a badge. A click, or Tab and then Enter or Space, replaces the map with the page until the reader closes it. Pages are numbered by the position of their concept, from top to bottom, then left to right.
- Printing shows the map with numbered badges, followed by all pages.
- Editing keys, with the canvas focused: Enter selects the first item and then edits the selected label, Tab and Shift+Tab step through the items, arrow keys move the selection, C adds a concept, R connects two selected concepts (or starts drawing a relation), I adds an image.

### Conversions

- A nested `ul` or `ol` becomes a left-to-right tree of concepts without pages, with an arrow from each item to its sub-items (the item text only). Back to a nested `ul`, roots are the concepts without an incoming arrow and sub-items follow the arrows from top to bottom; edge labels, styles, images and pages are not kept.
- `.json` imports and exports the data block's nodes, edges and images, not the pages. The import is stricter than the data block: it rejects empty or repeated ids, edges whose ends are not nodes of the file, and images that are not `data:image/` URLs.
- `image/svg+xml` exports a picture of the map, with labels as plain text.
<!-- webwriter:manual:end -->

<!-- webwriter:reference:start -->
## Usage
Each widget is a custom element with a script. From a CDN:

```html
<script type="module" src="https://cdn.jsdelivr.net/npm/@webwriter/advance-organizer/dist/widgets/webwriter-advance-organizer.js"></script>
<webwriter-advance-organizer></webwriter-advance-organizer>
```

With a bundler, run `npm install @webwriter/advance-organizer` and import `@webwriter/advance-organizer/widgets/webwriter-advance-organizer.js`.

## `WebwriterAdvanceOrganizer` (`<webwriter-advance-organizer>`)

A concept map or mind map that introduces a topic before learners study it: concept boxes joined
by arrows whose labels name the relation, optionally with pictures. Readers see the whole map, can
pan and zoom, and open a concept that has a page to read it in place of the map. Content: the data
block `<script type="application/json" slot="data">` with the nodes, edges and images, then one
`<webwriter-advance-organizer-page node-id="…">` for each concept that readers can open. The
organizer has no attributes to set.

**Data block:** The map: concepts with their position, shape, colors and label, the labeled lines between them, and pictures.

<details>
<summary>JSON Schema</summary>

```json
{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "$id": "https://cdn.jsdelivr.net/npm/@webwriter/advance-organizer@2/schemas/organizer.schema.json",
  "title": "Advance organizer",
  "description": "The map of a <webwriter-advance-organizer>: concepts (nodes), straight lines between them (edges) and pictures (images), positioned in canvas pixels with y growing downward. Only relative positions matter, since the view is fitted to the content. Ids are unique across all three lists. Colors are authored and do not follow the document theme. A missing list is empty; unknown keys are kept. The block is not checked when it loads: a node without `style` or `label`, or an edge without `style` (write {} for the defaults), stops the map from rendering. The widget rewrites the block on every change.",
  "type": "object",
  "properties": {
    "nodes": {
      "description": "The concepts, drawn above edges and images.",
      "type": "array",
      "items": {
        "$ref": "#/$defs/node"
      },
      "default": []
    },
    "edges": {
      "description": "The relations between concepts, drawn above images and below nodes.",
      "type": "array",
      "items": {
        "$ref": "#/$defs/edge"
      },
      "default": []
    },
    "images": {
      "description": "Pictures on the canvas, drawn below everything else. Usually added in the editor; otherwise write [].",
      "type": "array",
      "items": {
        "$ref": "#/$defs/image"
      },
      "default": []
    }
  },
  "$defs": {
    "node": {
      "description": "A concept: a shape with its label centered in it. A <webwriter-advance-organizer-page> whose node-id is this id makes it open that page.",
      "type": "object",
      "required": [
        "id",
        "kind",
        "position",
        "dimension",
        "style",
        "label"
      ],
      "properties": {
        "id": {
          "description": "Unique id, any non-empty string; readable slugs work. Edges' source and target and a page's node-id refer to it.",
          "type": "string",
          "minLength": 1,
          "examples": [
            "evaporation"
          ]
        },
        "kind": {
          "description": "Always \"node\". Edges attach only to items of this kind.",
          "const": "node"
        },
        "position": {
          "$ref": "#/$defs/point",
          "description": "Center of the shape."
        },
        "dimension": {
          "$ref": "#/$defs/size",
          "description": "Width and height of the shape. Labels wrap to the label area (a longer word breaks inside) but never shrink, and text that does not fit spills over the shape, so make the shape fit its label: allow about 0.6 × the font size per character, bold included, and 1.3 × per line, so 16 px \"Carbon dioxide\" needs about 135 × 21 px of label area."
        },
        "style": {
          "$ref": "#/$defs/nodeStyle"
        },
        "label": {
          "$ref": "#/$defs/label"
        }
      }
    },
    "nodeStyle": {
      "description": "How the shape is drawn.",
      "type": "object",
      "properties": {
        "shape": {
          "description": "Outline of the node; without it only the label is drawn. The label area is the whole rectangle, but only about 71 % of an ellipse's and 50 % of a diamond's width and height, so make those shapes larger.",
          "enum": [
            "rectangle",
            "ellipse",
            "diamond"
          ]
        },
        "fill": {
          "description": "Fill color, any CSS color. Default light gray.",
          "type": "string",
          "examples": [
            "#dbeafe"
          ]
        },
        "stroke": {
          "description": "Outline color, any CSS color. Default #131316. The page badge takes this color (or the fill, if there is no stroke).",
          "type": "string",
          "examples": [
            "#2563eb"
          ]
        },
        "strokeWidth": {
          "description": "Outline width in pixels.",
          "type": "number",
          "minimum": 0,
          "default": 1
        },
        "strokeStyle": {
          "description": "Outline pattern.",
          "enum": [
            "solid",
            "dashed",
            "dotted"
          ],
          "default": "solid"
        },
        "preset": {
          "description": "Toolbar preset that the style came from. A preset hides the style controls in the toolbar, even if the values differ from it; for a style of your own, leave it out or write \"custom\" (the same). It does not style the node, so also give its values (shape fill/stroke/width): main-topic rectangle #e4e4e7/#131316/3; subtopic ellipse #cffafe/#0891b2/2; detail rectangle #ffffff/#131316/1, dotted; term diamond #fef9c3/#ea580c/2; topic-a to topic-e rectangles #dbeafe/#2563eb, #dcfce7/#16a34a, #ffedd5/#ea580c, #ede9fe/#7c3aed, #fce7f3/#db2777, all width 2.",
          "enum": [
            "main-topic",
            "subtopic",
            "detail",
            "term",
            "topic-a",
            "topic-b",
            "topic-c",
            "topic-d",
            "topic-e",
            "custom"
          ]
        }
      }
    },
    "edge": {
      "description": "A straight line from the middle of a side of the source node to the middle of a side of the target node (a diamond's corner, an ellipse's outermost point). Edges on the same side of a node meet in one point, so use different sides to keep arrowheads apart, and pick sides that face each other. With more than four edges at a node, sides must be shared: two arrowheads on one point overlap, but plain ends (without an arrowhead, such as where an edge starts) can share a side with each other or with one arrowhead. An edge whose ends are not both nodes is not drawn.",
      "type": "object",
      "required": [
        "id",
        "kind",
        "source",
        "target",
        "style"
      ],
      "properties": {
        "id": {
          "description": "Unique id, any non-empty string.",
          "type": "string",
          "minLength": 1
        },
        "kind": {
          "description": "Always \"edge\".",
          "const": "edge"
        },
        "source": {
          "description": "Id of the node where the line starts.",
          "type": "string"
        },
        "sourcePosition": {
          "description": "Side of the source node where the line starts.",
          "enum": [
            "top",
            "bottom",
            "left",
            "right"
          ],
          "default": "right"
        },
        "target": {
          "description": "Id of the node where the line ends, not the source.",
          "type": "string"
        },
        "targetPosition": {
          "description": "Side of the target node where the line ends.",
          "enum": [
            "top",
            "bottom",
            "left",
            "right"
          ],
          "default": "left"
        },
        "style": {
          "$ref": "#/$defs/edgeStyle"
        },
        "label": {
          "$ref": "#/$defs/label",
          "description": "Names the relation. It sits on the middle of the line on a white background, wraps at the line's horizontal extent (at least 80 px), and covers the arrowhead of a short edge. Without it the line is unlabeled."
        }
      }
    },
    "edgeStyle": {
      "description": "How the line is drawn; {} draws a thin dark line without arrowheads.",
      "type": "object",
      "properties": {
        "stroke": {
          "description": "Color of the line and its arrowheads, any CSS color. Default #131316.",
          "type": "string"
        },
        "strokeWidth": {
          "description": "Line width in pixels; arrowheads grow with it.",
          "type": "number",
          "minimum": 0,
          "default": 1
        },
        "strokeStyle": {
          "description": "Line pattern.",
          "enum": [
            "solid",
            "dashed",
            "dotted"
          ],
          "default": "solid"
        },
        "markerEnd": {
          "description": "\"arrow\" draws an arrowhead at the target.",
          "enum": [
            "none",
            "arrow"
          ],
          "default": "none"
        },
        "markerStart": {
          "description": "\"arrow\" draws an arrowhead at the source.",
          "enum": [
            "none",
            "arrow"
          ],
          "default": "none"
        }
      }
    },
    "image": {
      "description": "A picture on the canvas. It cannot be the end of an edge or have a page.",
      "type": "object",
      "required": [
        "id",
        "kind",
        "position",
        "dimension",
        "src"
      ],
      "properties": {
        "id": {
          "description": "Unique id, any non-empty string.",
          "type": "string",
          "minLength": 1
        },
        "kind": {
          "description": "Always \"image\".",
          "const": "image"
        },
        "position": {
          "$ref": "#/$defs/point",
          "description": "Center of the picture."
        },
        "dimension": {
          "$ref": "#/$defs/size",
          "description": "Displayed width and height; the picture is stretched to fill them."
        },
        "src": {
          "description": "The picture as a data:image/… URL, as the editor stores it (re-encoded as WebP with the shorter side at most 1024 px, except SVG and GIF). Other URLs are shown, but paste and the JSON import drop or reject them.",
          "type": "string",
          "examples": [
            "data:image/webp;base64,…"
          ]
        },
        "alt": {
          "description": "Description of the picture. Kept, but not yet shown or announced.",
          "type": "string"
        },
        "style": {
          "description": "Border of the picture.",
          "type": "object",
          "properties": {
            "stroke": {
              "description": "Border color, any CSS color. Default #131316.",
              "type": "string"
            },
            "strokeWidth": {
              "description": "Border width in pixels; 0 draws no border.",
              "type": "number",
              "minimum": 0,
              "default": 0
            },
            "strokeStyle": {
              "description": "Border pattern.",
              "enum": [
                "solid",
                "dashed",
                "dotted"
              ],
              "default": "solid"
            }
          }
        }
      }
    },
    "label": {
      "description": "Plain text, centered and wrapped to the width of its area.",
      "type": "object",
      "required": [
        "text"
      ],
      "properties": {
        "text": {
          "description": "The text; \\n breaks a line.",
          "type": "string"
        },
        "bold": {
          "description": "Bold text.",
          "type": "boolean",
          "default": false
        },
        "italic": {
          "description": "Italic text.",
          "type": "boolean",
          "default": false
        },
        "underline": {
          "description": "Underlined text.",
          "type": "boolean",
          "default": false
        },
        "color": {
          "description": "Text color, any CSS color. Default #131316.",
          "type": "string"
        },
        "fontSize": {
          "description": "Font size in pixels; without it, the size of the surrounding text.",
          "type": "number",
          "exclusiveMinimum": 0,
          "examples": [
            16
          ]
        }
      }
    },
    "point": {
      "description": "A point in canvas pixels; y grows downward.",
      "type": "object",
      "required": [
        "x",
        "y"
      ],
      "properties": {
        "x": {
          "description": "Horizontal position in pixels.",
          "type": "number"
        },
        "y": {
          "description": "Vertical position in pixels, growing downward.",
          "type": "number"
        }
      }
    },
    "size": {
      "description": "A size in canvas pixels.",
      "type": "object",
      "required": [
        "width",
        "height"
      ],
      "properties": {
        "width": {
          "description": "Width in pixels.",
          "type": "number",
          "exclusiveMinimum": 0
        },
        "height": {
          "description": "Height in pixels.",
          "type": "number",
          "exclusiveMinimum": 0
        }
      }
    }
  }
}
```

</details>

**Signals:**
- `openConcept` (string): The label text of the concept whose page is open, or an empty string while the map is shown. Not stored in the document.

**Properties:**
- `nodes`: The concepts: the `nodes` of the data block. Assigning the property replaces them and rewrites the block.
- `edges`: The lines between concepts: the `edges` of the data block. Assigning the property replaces them and rewrites the block.
- `images`: The pictures: the `images` of the data block. Assigning the property replaces them and rewrites the block.

**Slots:**
- `data`: The data block.
- default: The concept pages, as `<webwriter-advance-organizer-page>` elements whose `node-id` is the `id` of a node.

**CSS parts:**
- `canvas`: The canvas with the nodes, edges and images.
- `page`: The section that shows one concept page below a header with its number and the concept label; shown when opened and when printing.

**CSS properties:**
- `--ao-selection-color`: Color of the selection outlines and handles while editing and of the keyboard focus ring on concepts. Defaults to `--ww-theme-accent-1`, then `#3b82f6`.
- `--ww-text-color`: Text color of the pages, their headers and the controls. Defaults to the inherited color; labels have their own `color`.
- `--ww-font-family`: Font of the labels, pages and controls. Defaults to the inherited font.

**Methods:**
- `addNode()`: Adds a "New concept" node (preset Topic A, 160 × 80) near the center of the view and selects it, like the Add concept action. Does nothing while a page is open.
- `addImage()`: Opens a file picker and places the chosen images near the center of the view as data URLs (re-encoded as WebP, except SVG and GIF), like the Add image action. Does nothing while a page is open.

**Editing config:** `label: Advance Organizer` · `definingAsContext: true` · `content: (webwriter-advance-organizer-page)*` · `importFormats: .json` · `exportFormats: .json, image/svg+xml`

## `WebwriterAdvanceOrganizerPage` (`<webwriter-advance-organizer-page>`)

The detail page of one concept in a `<webwriter-advance-organizer>`: flow content (headings,
paragraphs, lists, images, media, other widgets) that readers see when they open that concept.
It is only valid as a direct child of the organizer, with `node-id` set to the `id` of a node in
the organizer's data block; one page per node.

The page stays hidden until its concept is opened, and then replaces the map below a header
with the page number and the concept label. Printing shows all pages after the map. In the
editor, adding a page to a concept in the toolbar creates the element, and deleting the
concept removes its page.

| Name (Attribute Name) | Type | Description | Default |
| :-- | :-- | :-- | :-- |
| `nodeId` (`node-id`) | `string \| null` | Required: the `id` of the organizer node this page belongs to, e.g. `node-id="sun"`; that node then shows a badge that opens the page. A page whose `node-id` matches no node is never shown and gets removed. | `null` |

**Slots:**
- default: The page content.

**Editing config:** `label: Advance Organizer Page` · `definingForContent: true` · `content: (flow)*` · `uninsertable: true`

## Examples
Markup from the package's snippets: the most complete example of each widget variant, and one from each snippet. `…` marks a data URL shortened to its media type. Copy the structure and attribute encoding, then replace the content.

<details>
<summary>Concepts of WebWriter: <code>&lt;webwriter-advance-organizer&gt;</code></summary>

```html
<webwriter-advance-organizer lang="en">
  <script type="application/json" slot="data">
    {
      "nodes": [
        {
          "id": "webwriter",
          "kind": "node",
          "position": { "x": 0, "y": -180 },
          "dimension": { "width": 210, "height": 80 },
          "style": { "preset": "main-topic", "shape": "rectangle", "fill": "#e4e4e7", "stroke": "#131316", "strokeWidth": 3 },
          "label": { "text": "WebWriter", "bold": true, "fontSize": 20 }
        },
        {
          "id": "documents",
          "kind": "node",
          "position": { "x": -250, "y": 0 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-a", "shape": "rectangle", "fill": "#dbeafe", "stroke": "#2563eb", "strokeWidth": 2 },
          "label": { "text": "Documents", "bold": true, "fontSize": 16 }
        },
        {
          "id": "widgets",
          "kind": "node",
          "position": { "x": 0, "y": 0 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-b", "shape": "rectangle", "fill": "#dcfce7", "stroke": "#16a34a", "strokeWidth": 2 },
          "label": { "text": "Widgets", "bold": true, "fontSize": 16 }
        },
        {
          "id": "live-sessions",
          "kind": "node",
          "position": { "x": 250, "y": 0 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-d", "shape": "rectangle", "fill": "#ede9fe", "stroke": "#7c3aed", "strokeWidth": 2 },
          "label": { "text": "Live sessions", "bold": true, "fontSize": 16 }
        },
        {
          "id": "themes",
          "kind": "node",
          "position": { "x": -250, "y": 180 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-a", "shape": "rectangle", "fill": "#dbeafe", "stroke": "#2563eb", "strokeWidth": 2 },
          "label": { "text": "Themes", "fontSize": 16 }
        },
        {
          "id": "snippets",
          "kind": "node",
          "position": { "x": 0, "y": 180 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-b", "shape": "rectangle", "fill": "#dcfce7", "stroke": "#16a34a", "strokeWidth": 2 },
          "label": { "text": "Snippets", "fontSize": 16 }
        },
        {
          "id": "shared-data",
          "kind": "node",
          "position": { "x": 250, "y": 180 },
          "dimension": { "width": 180, "height": 76 },
          "style": { "preset": "topic-d", "shape": "rectangle", "fill": "#ede9fe", "stroke": "#7c3aed", "strokeWidth": 2 },
          "label": { "text": "Shared data", "fontSize": 16 }
        }
      ],
      "edges": [
        { "id": "authors-documents", "kind": "edge", "source": "webwriter", "sourcePosition": "left", "target": "documents", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#2563eb", "strokeWidth": 2 }, "label": { "text": "authors", "fontSize": 13 } },
        { "id": "offers-widgets", "kind": "edge", "source": "webwriter", "sourcePosition": "bottom", "target": "widgets", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#16a34a", "strokeWidth": 2 }, "label": { "text": "offers", "fontSize": 13 } },
        { "id": "hosts-sessions", "kind": "edge", "source": "webwriter", "sourcePosition": "right", "target": "live-sessions", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#7c3aed", "strokeWidth": 2 }, "label": { "text": "hosts", "fontSize": 13 } },
        { "id": "styled-by-themes", "kind": "edge", "source": "documents", "sourcePosition": "bottom", "target": "themes", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#2563eb", "strokeWidth": 2 }, "label": { "text": "styled by", "fontSize": 13 } },
        { "id": "reused-in-snippets", "kind": "edge", "source": "widgets", "sourcePosition": "bottom", "target": "snippets", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#16a34a", "strokeWidth": 2 }, "label": { "text": "reused in", "fontSize": 13 } },
        { "id": "collect-shared-data", "kind": "edge", "source": "live-sessions", "sourcePosition": "bottom", "target": "shared-data", "targetPosition": "top", "style": { "markerEnd": "arrow", "stroke": "#7c3aed", "strokeWidth": 2 }, "label": { "text": "collect", "fontSize": 13 } }
      ],
      "images": []
    }
  </script>
  <webwriter-advance-organizer-page node-id="webwriter">
    <h2>Concepts of WebWriter</h2>
    <p>WebWriter brings text, media, and interactive widgets together in HTML documents. This map introduces the ideas behind authoring and using those documents.</p>
    <p>Return to the map and open a concept to explore it. Follow the arrows to see how the concepts relate.</p>
    <ul>
      <li>Documents hold the learning content, and themes give it a consistent appearance.</li>
      <li>Widgets add interaction, and snippets provide ready-made examples.</li>
      <li>Live sessions let participants use the content together, with shared data where a widget supports it.</li>
    </ul>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="documents">
    <h2>Documents</h2>
    <p>A WebWriter document combines ordinary HTML content, such as headings, paragraphs, lists, and images, with interactive widgets.</p>
    <p>Authors arrange and edit the content. Readers explore the resulting material and use the interactions that its widgets provide.</p>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="widgets">
    <h2>Widgets</h2>
    <p>Widgets add activities and visualizations to a document. Examples include quizzes, simulations, diagrams, and this advance organizer.</p>
    <p>Each widget supplies its own controls. Authors configure it in edit mode; readers use the interactions offered in reading mode.</p>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="live-sessions">
    <h2>Live sessions</h2>
    <p>A live session connects a host with participants who use a document. Widgets that support sessions can collect responses and let the host review them.</p>
    <p>The available participant actions depend on the widget and the permissions chosen by the author or host.</p>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="themes">
    <h2>Themes</h2>
    <p>A theme gives a document a consistent visual style through choices such as fonts and colors. Widgets that support theming can follow those choices too.</p>
    <p>The content stays the same when its presentation changes.</p>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="snippets">
    <h2>Snippets</h2>
    <p>A snippet is a prepared piece of content that an author can insert into a document. It can contain a configured widget, example data, and supporting text.</p>
    <p>This concept map is a snippet. After inserting it, an author can rename concepts, move them, change relations, and edit these explanations.</p>
  </webwriter-advance-organizer-page>
  <webwriter-advance-organizer-page node-id="shared-data">
    <h2>Shared data</h2>
    <p>Widgets that support sharing can keep data for one participant, for a group, or for everyone in a session.</p>
    <ul>
      <li>Individual data lets participants work on their own responses.</li>
      <li>Group data supports a shared activity within a group.</li>
      <li>Data shared with everyone supports a common result.</li>
    </ul>
    <p>The available sharing choices depend on the widget.</p>
  </webwriter-advance-organizer-page>
</webwriter-advance-organizer>
```

</details>

## Snippets
Examples and templates that WebWriter inserts as they are: Concepts of WebWriter (`@webwriter/advance-organizer/snippets/concepts-of-webwriter.html`).

*Attributes configure a widget in HTML; properties, methods and events are its JavaScript API. Signals are values a widget publishes; a widget with an id publishes them as `#id[signal]`, which another widget's effect attribute reads. Editing config describes how [WebWriter](https://webwriter.app) treats the widget.*
<!-- webwriter:reference:end -->

---
*Generated with @webwriter/build@1.16.0*
