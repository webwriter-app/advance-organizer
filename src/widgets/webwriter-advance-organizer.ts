import { checkFileSize } from "@webwriter/widget/messages/shared";
import { html, nothing, PropertyValues, TemplateResult } from "lit";
import { LitElementWw, computed, signal } from "@webwriter/lit";
import { customElement, property, query, state } from "lit/decorators.js";
import { classMap } from "lit/directives/class-map.js";
import { styles } from "./webwriter-advance-organizer.styles";

import { AoToolbar } from "../components/toolbar/toolbar";
import { AoContextMenu } from "../components/ui/context-menu";
import { AoCanvas } from "../components/canvas/canvas";
import { labelStyles } from "../components/canvas/canvas.styles";

import shoelaceTheme from "@shoelace-style/shoelace/dist/themes/light.styles.js";
import { AoNodeActionsGroup } from "../components/toolbar/toolbar-groups/node-actions";
import { AoPageActionsGroup } from "../components/toolbar/toolbar-groups/page-actions";
import { provide } from "@lit/context";
import {
  documentContext,
  pageContext,
  selectionContext,
} from "../components/store/contexts";
import { DocumentController } from "../components/store/document";
import { SelectionController } from "../components/store/selection";
import { Edge, Id, Image, Node } from "../model/types";
import { AoPageEditActionsGroup } from "../components/toolbar/toolbar-groups/page-edit-actions";
import { AoPageInfoActionsGroup } from "../components/toolbar/toolbar-groups/page-info-actions";
import { PageController } from "../components/store/page";
import { KeyboardController } from "../components/store/keyboard";
import { insertNode, pickAndInsertImages } from "../components/canvas/insert";
import { AoCreateActionsGroup } from "../components/toolbar/toolbar-groups/create-actions";
import { AoEdgeActionsGroup } from "../components/toolbar/toolbar-groups/edge-actions";
import { ClipboardAction } from "../components/io/clipboard";
import { AoImageActionsGroup } from "../components/toolbar/toolbar-groups/image-actions";
import {
  getPrintEntries,
  renderPages,
  renderPrintOrganizer,
} from "../components/print/print";
import { AoTextActionsGroup } from "../components/toolbar/toolbar-groups/text-actions";
import { AoHelpActionsGroup } from "../components/toolbar/toolbar-groups/help-actions";

import { localizer } from "@webwriter/lit/localize";
import { jsonData } from "@webwriter/lit/data";
import { Permissions } from "@webwriter/lit/permissions";
import { sourceLocale, targetLocales } from "../../localization/generated/locale-codes.js";
import { organizerFromOutline, outlineFromOrganizer } from "../model/outline";
import { parseOrganizerJson } from "../model/organizer-json";
import { listFromOutline, outlineFromList } from "../components/io/outline-dom";
import { organizerToSvg } from "../components/io/svg-export";
import { presetStyle } from "../components/options/presets";
import { cache } from "lit/directives/cache.js";
import { guard } from "lit/directives/guard.js";

/**
 * A concept map or mind map that introduces a topic before learners study it: concept boxes joined
 * by arrows whose labels name the relation, optionally with pictures. Readers see the whole map, can
 * pan and zoom, and open a concept that has a page to read it in place of the map. Content: the data
 * block `<script type="application/json" slot="data">` with the nodes, edges and images, then one
 * `<webwriter-advance-organizer-page node-id="…">` for each concept that readers can open. The
 * organizer has no attributes to set.
 *
 * @data {schemas/organizer.schema.json} - The map: concepts with their position, shape, colors and label, the labeled lines between them, and pictures.
 *
 * @slot data - The data block.
 * @slot - The concept pages, as `<webwriter-advance-organizer-page>` elements whose `node-id` is the `id` of a node.
 *
 * @csspart canvas - The canvas with the nodes, edges and images.
 * @csspart page - The section that shows one concept page below a header with its number and the concept label; shown when opened and when printing.
 *
 * @cssprop --ao-selection-color - Color of the selection outlines and handles while editing and of the keyboard focus ring on concepts. Defaults to `--ww-theme-accent-1`, then `#3b82f6`.
 * @cssprop --ww-text-color - Text color of the pages, their headers and the controls. Defaults to the inherited color; labels have their own `color`.
 * @cssprop --ww-font-family - Font of the labels, pages and controls. Defaults to the inherited font.
 */

@customElement("webwriter-advance-organizer")
export class WebwriterAdvanceOrganizer extends LitElementWw {
  static override dataType = "application/json";

  static override styles = [styles, labelStyles, shoelaceTheme];

  /** @internal */
  static override shadowRootOptions: ShadowRootInit = {
    ...super.shadowRootOptions,
    slotAssignment: "manual" as const,
  };

  /** @internal */
  static override scopedElements = {
    "ao-toolbar": AoToolbar,
    "ao-context-menu": AoContextMenu,
    "ao-canvas": AoCanvas,

    "ao-create-actions": AoCreateActionsGroup,
    "ao-node-actions": AoNodeActionsGroup,
    "ao-edge-actions": AoEdgeActionsGroup,
    "ao-image-actions": AoImageActionsGroup,
    "ao-text-actions": AoTextActionsGroup,
    "ao-page-actions": AoPageActionsGroup,
    "ao-page-info-actions": AoPageInfoActionsGroup,
    "ao-page-edit-actions": AoPageEditActionsGroup,
    "ao-help-actions": AoHelpActionsGroup,
  };

  static conversions = {
    ul: { from: "loadList", to: "toList" },
    ol: { from: "loadList" },
  };

  override get options() {
    return {
      importJson: { type: "file" as const, accept: ".json", label: { _: "Import JSON", de: "JSON importieren" } },
      exportJson: { type: "button" as const, label: { _: "Export JSON", de: "JSON exportieren" } },
      exportSvg: { type: "button" as const, label: { _: "Export SVG", de: "SVG exportieren" } },
      organizer: {
        label: this.msg("Organizer"),
        open: true,
        controls: {
          addNode: {
            type: "button" as const,
            label: this.msg("Add concept"),
            icon: "Add",
            intent: "default" as const,
          },
          addImage: {
            type: "button" as const,
            label: this.msg("Add image"),
            icon: "Image",
            intent: "default" as const,
          },
        },
      },
    };
  }

  protected override localize = localizer(this, {
    sourceLocale,
    targetLocales,
    load: (locale) => import(`../../localization/generated/${locale}.ts`),
    drawer: true,
  });
  /** @internal Localized message lookup, also used by the labels of `options`. */
  readonly msg = this.localize.msg;

  #permissions = new Permissions(this);

  #openConcept = signal("");

  readonly signals = {
    /** The label text of the concept whose page is open, or an empty string while the map is shown. Not stored in the document. */
    openConcept: { signal: computed(() => this.#openConcept.get()), shape: "string", label: "Open concept" },
  };

  #data = jsonData(this, {
    defaults: { nodes: [] as readonly Node[], edges: [] as readonly Edge[], images: [] as readonly Image[] },
    changed: (value) => this.doc.load([...value.nodes], [...value.edges], [...value.images]),
  });

  /** @internal */
  @provide({
    context: documentContext,
  })
  accessor doc = new DocumentController(this);

  /** @internal */
  @provide({
    context: selectionContext,
  })
  accessor selection = new SelectionController(this, this.doc);

  /** @internal */
  @provide({
    context: pageContext,
  })
  accessor pages = new PageController(this, this.doc);

  /** The concepts: the `nodes` of the data block. Assigning the property replaces them and rewrites the block. */
  @property({ type: Array, attribute: false, state: true })
  accessor nodes: Node[] = [];

  /** The lines between concepts: the `edges` of the data block. Assigning the property replaces them and rewrites the block. */
  @property({ type: Array, attribute: false, state: true })
  accessor edges: Edge[] = [];

  /** The pictures: the `images` of the data block. Assigning the property replaces them and rewrites the block. */
  @property({ type: Array, attribute: false, state: true })
  accessor images: Image[] = [];

  @state()
  private accessor _openPage: Id | null = null;

  @state()
  private accessor _contextMenu: { x: number; y: number } | null = null;

  @state()
  private accessor _drawingEdge = false;

  @query("ao-canvas")
  private accessor canvas!: AoCanvas | null;

  // Used to differentiate between own changes and changes from outside when properties change
  private _publishedDocument?: {
    nodes: Node[];
    edges: Edge[];
    images: Image[];
  };

  constructor() {
    super();
    new KeyboardController(this);
    this.doc.subscribe(() => {
      const snapshot = {
        nodes: this.doc.nodes,
        edges: this.doc.edges,
        images: this.doc.images,
      };

      this._publishedDocument = snapshot;
      this.nodes = snapshot.nodes;
      this.edges = snapshot.edges;
      this.images = snapshot.images;
      this.#data.set(snapshot);
      // Written in this task, together with the pages that the change removed.
      this.#data.flush();
    });
  }

  override connectedCallback(): void {
    super.connectedCallback();
    this.addEventListener("focusout", this._onFocusOut);
    this.addEventListener("copy", this._onCopy);
    this.addEventListener("cut", this._onCut);
    this.addEventListener("paste", this._onPaste);
  }

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    this.removeEventListener("focusout", this._onFocusOut);
    this.removeEventListener("copy", this._onCopy);
    this.removeEventListener("cut", this._onCut);
    this.removeEventListener("paste", this._onPaste);
  }

  private _onFocusOut = (): void => {
    queueMicrotask(() => {
      if (!this.isConnected || this.selection.isEmpty()) return;
      if (!document.hasFocus()) return;
      const active = document.activeElement;
      if (active === this || this.contains(active)) return;
      this.selection.clear();
    });
  };

  private _canvasTarget(e: Event): AoCanvas | null {
    if (this._openPage !== null) return null;
    const path = e.composedPath();
    // The canvas inherits contenteditable from the host, but is not a text editor.
    const boundary = this.canvas && path.includes(this.canvas) ? this.canvas : this;
    const boundaryIndex = path.indexOf(boundary);
    const inner = boundaryIndex === -1 ? path : path.slice(0, boundaryIndex);
    if (inner.some(isEditableTarget)) return null;
    return this.canvas;
  }

  /** @internal */
  keyboardTarget(e: KeyboardEvent): AoCanvas | null {
    const canvas = this._canvasTarget(e);
    if (!canvas) return null;
    const path = e.composedPath();
    if (path[0] === this || path.includes(canvas)) return canvas;
    return e.key === "Escape" && canvas.drawingEdge ? canvas : null;
  }

  private _onCopy = (e: ClipboardEvent): void => {
    this._canvasTarget(e)?.handleCopy(e);
  };

  private _onCut = (e: ClipboardEvent): void => {
    this._canvasTarget(e)?.handleCut(e);
  };

  private _onPaste = (e: ClipboardEvent): void => {
    this._canvasTarget(e)?.handlePaste(e);
  };

  private _insertNode = (): void => {
    if (!this.canvas) return;
    insertNode(this.canvas.insertPosition(), this.canvas);
  };

  /**
   * Adds a "New concept" node (preset Topic A, 160 × 80) near the center of the view and selects it,
   * like the Add concept action. Does nothing while a page is open.
   */
  addNode(): void { this._insertNode(); }

  private _insertImage = (): void => {
    if (!this.canvas) return;
    void pickAndInsertImages(this.canvas.insertPosition(), this.canvas);
  };

  /**
   * Opens a file picker and places the chosen images near the center of the view as data URLs
   * (re-encoded as WebP, except SVG and GIF), like the Add image action. Does nothing while a page
   * is open.
   */
  addImage(): void { this._insertImage(); }

  /** @internal */
  loadList(fragment: DocumentFragment): boolean {
    const list = fragment.querySelector("ul, ol");
    const outline = list ? outlineFromList(list) : [];
    if (!outline.length) return false;
    const preset = (depth: number) =>
      presetStyle(depth === 0 ? "main-topic" : depth === 1 ? "subtopic" : "detail");
    const { nodes, edges } = organizerFromOutline(outline, preset);
    this.doc.load(nodes, edges, []);
    return true;
  }

  /** @internal */
  toList(): HTMLUListElement | null {
    const outline = outlineFromOrganizer(this.doc.nodes, this.doc.edges);
    return outline.length ? listFromOutline(outline) : null;
  }

  /** @internal */
  async importJson([file]: File[]): Promise<() => void> {
    // Leave room for an embedded 8 MiB media file encoded as a data URL.
    await checkFileSize(this, file, 12);
    const { nodes, edges, images } = parseOrganizerJson(await file.text(), this.msg);
    return () => this.doc.load(nodes, edges, images);
  }

  /** @internal */
  exportJson(): File {
    const data = { nodes: this.doc.nodes, edges: this.doc.edges, images: this.doc.images };
    return new File([JSON.stringify(data, null, 2)], "advance-organizer.json", { type: "application/json" });
  }

  /** @internal */
  exportSvg(): File | null {
    const svg = organizerToSvg(this.doc.nodes, this.doc.edges, this.doc.images);
    return svg ? new File([svg], "advance-organizer.svg", { type: "image/svg+xml" }) : null;
  }

  protected override willUpdate(changedProperties: PropertyValues): void {
    super.willUpdate(changedProperties);
    if (this._openPage !== null && !this.pages.hasPage(this._openPage)) {
      this._openPage = null;
    }
    if (changedProperties.has("_openPage") && this._openPage !== null) {
      this._drawingEdge = false;
    }
    if (
      changedProperties.has("nodes") ||
      changedProperties.has("edges") ||
      changedProperties.has("images")
    ) {
      const published = this._publishedDocument;
      if (
        this.nodes !== published?.nodes ||
        this.edges !== published?.edges ||
        this.images !== published?.images
      ) {
        this.doc.load(this.nodes, this.edges, this.images);
      }
    }
  }

  protected override updated(changedProperties: PropertyValues): void {
    super.updated(changedProperties);
    if (changedProperties.has("_openPage")) {
      const prevPage = changedProperties.get("_openPage") as Id | null;
      if (prevPage !== null) {
        const closedPage = this.pages.getPage(prevPage);
        closedPage
          ?.querySelectorAll<HTMLMediaElement>("audio, video")
          .forEach((m) => m.pause());
      }
    }
    this._assignPages();
    this.#openConcept.set(
      this._openPage === null ? "" : (this.doc.get(this._openPage) as Node | undefined)?.label.text ?? "",
    );
  }

  private _assignPages(): void {
    const slots =
      this.renderRoot.querySelectorAll<HTMLSlotElement>("slot[data-page]");
    for (const slot of slots) {
      const page = this.pages.getPage(slot.dataset["page"]!);
      if (page && slot.assignedElements()[0] !== page) {
        slot.assign(page);
      }
    }
  }

  private _closeContextMenu(): void {
    this.canvas?.shadowRoot?.querySelector<SVGSVGElement>("svg")?.focus({ preventScroll: true });
    this._contextMenu = null;
  }

  private _openPageForNode(pageId: Id | null): void {
    if (pageId === null) {
      return;
    }
    if (!this.pages.hasPage(pageId)) {
      if (!this.#permissions.editing) {
        return;
      }
      this.pages.addPage(pageId);
    }
    this._openPage = pageId;
  }

  private _renderToolbar(): TemplateResult | typeof nothing {
    if (this._openPage === null && !this.#permissions.editing) {
      return nothing;
    }

    return html`<ao-toolbar
      class=${classMap({ "page-view": this._openPage !== null })}>
      ${this._openPage === null
        ? html`<ao-create-actions
              .drawingEdge=${this._drawingEdge}
              @toggle-draw-edge=${() => this.canvas?.toggleDrawEdge()}
              @add-node=${this._insertNode}
              @add-image=${this._insertImage}></ao-create-actions>
            <div class="spacer"></div>
            ${AoNodeActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-node-actions></ao-node-actions>`
              : nothing}
            ${AoEdgeActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-edge-actions></ao-edge-actions>`
              : nothing}
            ${AoImageActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-image-actions></ao-image-actions>`
              : nothing}
            ${AoTextActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-text-actions></ao-text-actions>`
              : nothing}
            ${AoPageActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-page-actions
                  @open-page=${(e: CustomEvent<{ pageId: Id | null }>) =>
                    this._openPageForNode(e.detail.pageId)}></ao-page-actions>`
              : nothing}
            ${AoHelpActionsGroup.isApplicable(this.doc, this.selection)
              ? html`<ao-help-actions></ao-help-actions>`
              : nothing}`
        : html`<ao-page-info-actions
              .openPageId=${this._openPage}
              @close-page=${() => {
                this._openPage = null;
              }}></ao-page-info-actions>
            <div class="spacer"></div>
            <ao-page-edit-actions
              data-ww-can="edit"
              @delete-page=${() => {
                if (this._openPage !== null) {
                  this.pages.removePage(this._openPage);
                  this._openPage = null;
                }
              }}></ao-page-edit-actions>`}
    </ao-toolbar>`;
  }

  protected override render(): TemplateResult {
    const printEntries = getPrintEntries(this.doc, this.pages);
    return html`<div class="root${this.#permissions.editing ? "" : " reading"}">
      ${this._renderToolbar()}
      ${cache(
        this._openPage === null
          ? html`<ao-canvas
                part="canvas"
                .editable=${this.#permissions.editing}
                @draw-edge-change=${(e: CustomEvent<{ active: boolean }>) => {
                  this._drawingEdge = e.detail.active;
                }}
                @open-page=${(e: CustomEvent<{ pageId: Id | null }>) =>
                  this._openPageForNode(e.detail.pageId)}
                @open-context-menu=${(
                  e: CustomEvent<{ x: number; y: number }>,
                ) => {
                  const rect = this.getBoundingClientRect();
                  this._contextMenu = {
                    x: e.detail.x - rect.left,
                    y: e.detail.y - rect.top,
                  };
                }}></ao-canvas>
              ${this._contextMenu
                ? html`<ao-context-menu
                    .x=${this._contextMenu.x}
                    .y=${this._contextMenu.y}
                    @clipboard-action=${(
                      e: CustomEvent<{ action: ClipboardAction }>,
                    ) => {
                      this.canvas?.runClipboardAction(e.detail.action);
                    }}
                    @close-context-menu=${() =>
                      this._closeContextMenu()}></ao-context-menu>`
                : nothing}`
          : nothing,
      )}
      ${guard(
        [this.nodes, this.edges, this.images, printEntries.map((e) => e.node.id).join()],
        () => renderPrintOrganizer(this.doc, printEntries),
      )}
      ${renderPages(printEntries, this._openPage)}
    </div>`;
  }
}

function isEditableTarget(target: EventTarget): boolean {
  return (
    target instanceof HTMLInputElement ||
    target instanceof HTMLTextAreaElement ||
    (target instanceof HTMLElement && target.isContentEditable)
  );
}
