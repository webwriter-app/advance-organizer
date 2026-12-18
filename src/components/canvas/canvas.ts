import { widgetMsg } from "@webwriter/lit/localize";
import { LitElementWw } from "@webwriter/lit";
import { Viewport } from "@webwriter/lit/viewport";
import { html, nothing, PropertyValues, type TemplateResult } from "lit";
import { labelStyles, canvasStyles } from "./canvas.styles";
import { renderNode } from "./node";
import { renderEdge } from "./edge";
import { consume } from "@lit/context";
import {
  documentContext,
  pageContext,
  selectionContext,
} from "../store/contexts";
import { SelectionController } from "../store/selection";
import { PageController } from "../store/page";
import { renderOverlay } from "./overlay";
import { DocumentController } from "../store/document";
import { SubscribeController } from "../store/subscribe";
import { repeat } from "lit/directives/repeat.js";
import {
  AnchorRendering,
  EdgePosition,
  Id,
  Point,
  ResizeHandle,
} from "../../model/types";
import { property, state } from "lit/decorators.js";
import { ANCHOR_HOVER_RADIUS, INTERACTIVE_SELECTOR } from "./helper";
import { ClipboardAction } from "../io/clipboard";
import { AoZoomControls } from "../ui/zoom-controls";
import { ZoomController } from "./zoom";
import { renderImage } from "./image";
import { AoDragOverlay } from "../ui/drag-overlay";
import {
  copySelection,
  cutSelection,
  pasteFromEvent,
  runClipboardAction as performClipboardAction,
} from "./copy-paste";
import { DropController } from "./drop";
import { InteractionMode, ModeContext } from "./modes/types";
import { getHandlers, handlesPointerMove } from "./modes";
import { beginDrag } from "./modes/drag";
import { beginResize } from "./modes/resize";
import { beginRectangleSelect } from "./modes/rectangle-select";
import { beginReanchor } from "./modes/reanchor-edge";
import {
  beginDrawEdge as startDrawEdgeMode,
  beginDrawEdgeFromAnchor,
  findAnchorTarget,
  handleDrawEdgeClick,
  renderDrawEdgePreview,
} from "./modes/draw-edge";
import { findNearestAnchor, SnapHighlighter } from "./snap";
import { LabelEditController, EDITOR_CLASS } from "./label-edit";
import { LongPressController } from "./long-press";
import { insertNode } from "./insert";

export class AoCanvas extends LitElementWw {
  readonly msg = widgetMsg(this);
  static override scopedElements = {
    "ao-zoom-controls": AoZoomControls,
    "ao-drag-overlay": AoDragOverlay,
  };

  @consume({ context: documentContext })
  accessor doc!: DocumentController;

  @consume({ context: selectionContext })
  accessor selection!: SelectionController;

  @consume({ context: pageContext })
  accessor pages!: PageController;

  @property({ type: Boolean, reflect: true })
  override accessor editable = true;

  @state()
  accessor imageError = "";

  @state()
  private accessor _mode: InteractionMode = { kind: "idle" };

  @state()
  private accessor _hoveredAnchor: {
    nodeId: Id;
    position: EdgePosition;
  } | null = null;

  private readonly _labelEdit = new LabelEditController(this);

  get editingId(): Id | null {
    return this._labelEdit.editingId;
  }

  private _rafId: number | null = null;
  private _pendingPointer: Point | null = null;
  private _lastItemClick: { id: Id; time: number } | null = null;
  private _shiftKey: boolean = false;

  private static readonly DOUBLE_CLICK_MS = 400;
  private static readonly MIN_ZOOM = 0.25;
  private static readonly MAX_ZOOM = 4;

  private readonly _viewport = new Viewport(this, {
    bounds: () => this._zoomController.panLimit(),
    margin: ZoomController.PAN_MARGIN,
    can: () => this._zoomController.panningEnabled(),
  });

  private readonly _zoomController = new ZoomController(
    this,
    this._viewport,
    AoCanvas.MAX_ZOOM,
    () => this.editable,
    () => [...this.doc.nodes, ...this.doc.images],
  );

  private readonly _snapHighlighter = new SnapHighlighter();

  private readonly _longPress = new LongPressController((origin) =>
    this._onLongPress(origin),
  );

  private _lastPointerType: string = "mouse";

  private readonly _dropController = new DropController(
    this,
    this._zoomController,
  );

  private _modeContextCache: ModeContext | null = null;

  private get _modeContext(): ModeContext {
    return (this._modeContextCache ??= {
      doc: this.doc,
      selection: this.selection,
      zoom: this._zoomController,
      snap: this._snapHighlighter,
      root: this.renderRoot,
      host: this,
      shiftKeyPressed: () => this._shiftKey,
      setMode: (mode) => {
        this._mode = mode;
        this._pendingPointer = null;
      },
      resetMode: () => this._resetMode(),
    });
  }

  protected override willUpdate(changedProperties: PropertyValues): void {
    if (changedProperties.has("editable") && !this.editable) {
      this.selection?.clear();
      this._resetMode();
    }

    if (this.drawingEdge && this.selection && !this.selection.isEmpty()) {
      this._resetMode();
    }

    if (this._hoveredAnchor && !this._tracksAnchorHover()) {
      this._hoveredAnchor = null;
    }
  }

  protected override updated(changedProperties: PropertyValues): void {
    if (!changedProperties.has("_mode")) return;
    const previous = changedProperties.get("_mode") as
      | InteractionMode
      | undefined;
    if ((previous?.kind === "draw-edge") === this.drawingEdge) return;
    this.dispatchEvent(
      new CustomEvent("draw-edge-change", {
        detail: { active: this.drawingEdge },
        bubbles: true,
        composed: true,
      }),
    );
  }

  protected override firstUpdated(_changedProperties: PropertyValues): void {
    new SubscribeController(this, this.doc);
    new SubscribeController(this, this.selection);
    new SubscribeController(this, this.pages);

    this._attach();
  }

  override connectedCallback(): void {
    super.connectedCallback();
    if (this.hasUpdated) {
      this._attach();
      // The module reads the template after a render.
      this.requestUpdate();
    }
  }

  override disconnectedCallback(): void {
    this._zoomController.remember();
    super.disconnectedCallback();
    this._labelEdit.commit();
    this._resetMode();
    this._detachSvgListeners();
  }

  private _attach(): void {
    const svg = this.renderRoot.querySelector<SVGSVGElement>("svg");
    if (!svg) return;

    this._zoomController.init(svg);
    this._attachSvgListeners();
  }

  private _attachSvgListeners(): void {
    const svg = this.renderRoot?.querySelector<SVGSVGElement>("svg");
    svg?.addEventListener("touchstart", this._onTouchStartCapture, {
      capture: true,
      passive: true,
    });
    svg?.addEventListener("mousedown", this._onMouseDownCapture, {
      capture: true,
    });
  }

  private _detachSvgListeners(): void {
    const svg = this.renderRoot?.querySelector<SVGSVGElement>("svg");
    svg?.removeEventListener("touchstart", this._onTouchStartCapture, {
      capture: true,
    });
    svg?.removeEventListener("mousedown", this._onMouseDownCapture, {
      capture: true,
    });
  }

  static override styles = [labelStyles, canvasStyles];

  protected override render(): TemplateResult {
    return html`<svg
        data-ww-viewport="canvas"
        data-ww-viewport-zoom="${AoCanvas.MIN_ZOOM} ${AoCanvas.MAX_ZOOM}"
        data-ww-viewport-fit="none"
        style="touch-action: none"
        width="100%"
        height="100%"
        tabindex="0"
        aria-label=${this.msg("Advance organizer")}
        @pointerdown=${this._onPointerDown}
        @pointermove=${this._onPointerMove}
        @pointerup=${this._onPointerUp}
        @pointercancel=${this._onPointerCancel}
        @dblclick=${this._onDoubleClick}
        @pointerleave=${() => (this._hoveredAnchor = null)}
        @keydown=${(e: KeyboardEvent) => {
          this._onNodeKeydown(e);
          this._labelEdit.onKeydown(e);
        }}
        @focusout=${(e: FocusEvent) => this._labelEdit.onFocusOut(e)}
        @contextmenu=${this._onContextMenu}
        @dragover=${this._dropController.onDragOver}
        @dragleave=${this._dropController.onDragLeave}
        @drop=${this._dropController.onDrop}>
        <g
          class="viewport"
          transform="translate(${this._viewport.x} ${this._viewport.y}) scale(${this._viewport.scale})">
          <g class="background"></g>
          <g class="images">
            ${repeat(this.doc.images, (img) => img.id, renderImage)}
          </g>
          <g class="edges">
            ${repeat(
              this.doc.edges,
              (e) => e.id,
              (e) => renderEdge(e, this.doc, this._labelEdit.isEditing(e.id)),
            )}
            ${renderDrawEdgePreview(this._mode, this.doc)}
          </g>
          <g class="nodes">
            ${repeat(
              this.doc.nodes,
              (n) => n.id,
              (n) =>
                renderNode(
                  n,
                  this.pages.hasPage(n.id),
                  this._labelEdit.isEditing(n.id),
                  undefined,
                  !this.editable && this.pages.hasPage(n.id),
                ),
            )}
          </g>
          <g class="overlays">
            ${renderOverlay(
              this.selection,
              this.doc,
              this._zoomController.scale,
              this._anchorRendering(),
              this._mode.kind === "rectangle-select"
                ? { start: this._mode.start, touch: this._mode.touch }
                : null,
            )}
          </g>
        </g>
      </svg>
      ${this.editable && this.imageError ? html`<p class="image-error" role="alert">${this.imageError}</p>` : nothing}
      <ao-zoom-controls
        minZoom=${AoCanvas.MIN_ZOOM}
        maxZoom=${AoCanvas.MAX_ZOOM}
        .zoomLevel=${this._zoomController.scale}
        @zoom-in=${() => this._zoomController.zoomIn()}
        @zoom-out=${() => this._zoomController.zoomOut()}
        @center-view=${() => this._zoomController.fitToContent()}>
      </ao-zoom-controls>
      ${this.editable && this.doc.isEmpty()
        ? html`<div class="empty-hint">
            ${this.msg("Double click / long tap to add a concept")}
          </div>`
        : nothing}
      ${this._dropController.imageCount === null
        ? nothing
        : html`<ao-drag-overlay .imageCount=${this._dropController.imageCount}>
          </ao-drag-overlay>`}`;
  }

  private _anchorRendering(): AnchorRendering {
    if (this._mode.kind === "reanchor-edge") {
      return { kind: "all", skipNodeId: this._mode.otherNodeId };
    }
    if (this._mode.kind === "draw-edge") {
      const source = this._mode.source;
      return { kind: "all", ...(source && { skipNodeId: source.nodeId }) };
    }
    if (this._hoveredAnchor) {
      return { kind: "single", ...this._hoveredAnchor };
    }
    return { kind: "none" };
  }

  private _isInteractiveTarget(target: EventTarget | null): boolean {
    return !!(target as Element | null)?.closest(INTERACTIVE_SELECTOR);
  }

  private _onTouchStartCapture = (e: TouchEvent): void => {
    if (this._isInteractiveTarget(e.target)) {
      e.stopPropagation();
    }
  };

  private _onMouseDownCapture = (e: MouseEvent): void => {
    if (e.button === 1) e.preventDefault();
  };

  insertPosition(): Point {
    return this._zoomController.viewportCenter();
  }

  startLabelEdit(id: Id): void {
    this._labelEdit.start(id);
  }

  cancelInteraction(): boolean {
    if (this._mode.kind === "idle") return false;
    this._resetMode();
    return true;
  }

  handleCopy(e: ClipboardEvent): void {
    copySelection(e, this);
  }

  handleCut(e: ClipboardEvent): void {
    if (!this.editable) return;
    cutSelection(e, this);
  }

  handlePaste(e: ClipboardEvent): void {
    if (!this.editable) return;
    pasteFromEvent(e, this._zoomController.visibleBounds(), this);
  }

  async runClipboardAction(action: ClipboardAction): Promise<void> {
    if (!this.editable) return;
    await performClipboardAction(
      action,
      this._zoomController.visibleBounds(),
      this,
    );
  }

  private _onPointerDown(e: PointerEvent): void {
    this._lastPointerType = e.pointerType;

    // Ignore clicks inside the label being edited, they are handled by the contenteditable div
    if ((e.target as Element).closest(`.${EDITOR_CLASS}`)) return;

    if (e.button !== 0) return; // ignore non-left clicks

    // In student mode, clicking on a node opens the page for that node instead of selecting it
    if (!this.editable) {
      const itemEl = (e.target as Element).closest<SVGElement>(
        "[data-item-id]",
      );
      const id = itemEl?.dataset["itemId"];
      if (id && this.doc.get(id)?.kind === "node") {
        this._openPage(id);
      }
      return;
    }

    if (this._mode.kind === "draw-edge") {
      // The press belongs to the edge, not to the viewport's drag to pan.
      e.preventDefault();
      handleDrawEdgeClick(e, this._mode, this._modeContext);
      return;
    }

    // A second finger during a gesture is meant for panning or pinch zooming.
    if (e.pointerType === "touch" && this._mode.kind !== "idle") {
      this._longPress.cancel();
      return;
    }

    this._shiftKey = e.shiftKey;

    const target = e.target as Element;

    // Clicking or dragging from a hovered anchor point starts a new edge there.
    const anchorTarget = findAnchorTarget(target);
    if (anchorTarget) {
      beginDrawEdgeFromAnchor(anchorTarget, this._modeContext);
      const svg = e.currentTarget as SVGSVGElement;
      svg.focus({ preventScroll: true });
      svg.setPointerCapture(e.pointerId);
      return;
    }

    // A click on the badge opens the connected page, even in edit mode.
    const badgeEl = target.closest(".badge");
    if (badgeEl) {
      const nodeId =
        badgeEl.closest<SVGElement>("[data-item-id]")?.dataset["itemId"];
      if (nodeId) {
        e.preventDefault();
        this._openPage(nodeId);
        return;
      }
    }

    const handleEl = target.closest<SVGElement>("[data-handle]");
    const itemEl = !handleEl
      ? target.closest<SVGElement>("[data-item-id]")
      : null;
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;

    if (handleEl) {
      const handle = handleEl.dataset["handle"]!;
      const groupEl = handleEl.closest<SVGElement>("[data-resize-id]");
      const resizeId = groupEl?.dataset["resizeId"];
      if (!resizeId || !this.selection.has(resizeId)) return;
      const item = this.doc.get(resizeId);
      if (!item) return;
      if (item.kind === "node" || item.kind === "image") {
        beginResize(e, resizeId, handle as ResizeHandle, this._modeContext);
      } else if (item.kind === "edge") {
        beginReanchor(
          e,
          resizeId,
          handle as "source" | "target",
          this._modeContext,
        );
      }
    } else if (itemEl) {
      const id = itemEl.dataset["itemId"]!;

      if (additive) {
        this.selection.toggle(id);
      } else if (!this.selection.has(id)) {
        this.selection.select(new Set<Id>([id]));
      }

      const isDoubleClick =
        this._lastItemClick?.id === id &&
        e.timeStamp - this._lastItemClick.time < AoCanvas.DOUBLE_CLICK_MS;
      this._lastItemClick = { id, time: e.timeStamp };

      const item = this.doc.get(id);
      if (isDoubleClick && (item?.kind === "node" || item?.kind === "edge")) {
        // Suppress browser focus handling
        e.preventDefault();
        this._lastItemClick = null;
        this._labelEdit.start(id);
        return;
      }

      beginDrag(e, this._modeContext);
      if (e.pointerType === "touch") this._longPress.start(e);
    } else {
      if (!additive) this.selection.clear();
      if (e.pointerType === "touch") {
        this._longPress.start(e);
      } else if (!e.shiftKey) {
        // A drag on the background selects; Shift+drag is left to the viewport to pan.
        e.preventDefault();
        beginRectangleSelect({ x: e.clientX, y: e.clientY }, this._modeContext);
      }
    }

    const svg = e.currentTarget as SVGSVGElement;
    svg.focus({ preventScroll: true });
    svg.setPointerCapture(e.pointerId);
  }

  /** Readers open the page of a focused node with Enter or Space. */
  private _onNodeKeydown(e: KeyboardEvent): void {
    if (this.editable || (e.key !== "Enter" && e.key !== " ")) return;
    const id = (e.target as Element).closest<SVGElement>("[data-item-id]")
      ?.dataset["itemId"];
    if (!id || !this.pages.hasPage(id)) return;
    e.preventDefault();
    this._openPage(id);
  }

  private _onDoubleClick(e: MouseEvent): void {
    if (!this.editable || this._mode.kind !== "idle") return;
    if (this._isInteractiveTarget(e.target)) return;
    e.preventDefault();
    this._insertConcept({ x: e.clientX, y: e.clientY });
  }

  private _insertConcept(origin: Point): void {
    insertNode(this._zoomController.clientToScene(origin.x, origin.y), this);
  }

  private _onLongPress(origin: Point): void {
    if (!this.editable || !this.isConnected) return;
    navigator.vibrate?.(20);
    if (this._mode.kind === "idle") {
      this._insertConcept(origin);
    }
  }

  get drawingEdge(): boolean {
    return this._mode.kind === "draw-edge";
  }

  toggleDrawEdge(): void {
    if (this.drawingEdge) this._resetMode();
    else startDrawEdgeMode(this._modeContext);
  }

  private _onPointerMove(e: PointerEvent): void {
    this._longPress.onPointerMove(e);
    if (this._longPress.pending) return;
    if (!handlesPointerMove(this._mode) && !this._tracksAnchorHover()) return;

    this._pendingPointer = { x: e.clientX, y: e.clientY };
    this._shiftKey = e.shiftKey;

    if (this._rafId === null) {
      this._rafId = requestAnimationFrame(() => {
        this._rafId = null;
        const pointer = this._pendingPointer;
        if (!pointer) return;
        if (this._tracksAnchorHover()) {
          this._updateAnchorHover(pointer);
        } else {
          getHandlers(this._mode)?.onPointerMove?.(
            pointer,
            this._mode,
            this._modeContext,
          );
        }
      });
    }
  }

  private _tracksAnchorHover(): boolean {
    return (
      this.editable &&
      this._mode.kind === "idle" &&
      this.editingId === null &&
      this.selection.isEmpty()
    );
  }

  private _updateAnchorHover(pointer: Point): void {
    const scenePoint = this._zoomController.clientToScene(pointer.x, pointer.y);
    const nearest = findNearestAnchor(
      this.doc.nodes,
      scenePoint,
      Math.min(
        ANCHOR_HOVER_RADIUS / this._zoomController.scale,
        ANCHOR_HOVER_RADIUS,
      ),
    );
    const anchor = nearest
      ? { nodeId: nearest.nodeId, position: nearest.position }
      : null;

    if (
      anchor?.nodeId !== this._hoveredAnchor?.nodeId ||
      anchor?.position !== this._hoveredAnchor?.position
    ) {
      this._hoveredAnchor = anchor;
    }
  }

  private _onPointerCancel = (e: PointerEvent): void => {
    this._longPress.cancel();
    this._onPointerUp(e);
  };

  private _onPointerUp(e?: PointerEvent): void {
    if (e) this._shiftKey = e.shiftKey;

    const held = e ? this._longPress.heldPress(e.pointerId) : null;
    if (held) {
      this._resetMode();
      if (held.target?.closest("[data-item-id]")) {
        this._openContextMenuAt(held.origin, held.target);
      }
      return;
    }

    const handlers = getHandlers(this._mode);
    if (this._pendingPointer) {
      handlers?.onPointerUp?.(
        this._pendingPointer,
        this._mode,
        this._modeContext,
      );
    }

    if (!handlers?.persistOnPointerUp) this._resetMode();
  }

  private _resetMode(): void {
    this._longPress.cancel();
    getHandlers(this._mode)?.onCancel?.(this._mode, this._modeContext);
    if (this._rafId !== null) {
      cancelAnimationFrame(this._rafId);
      this._rafId = null;
    }
    this._pendingPointer = null;
    if (this._mode.kind !== "idle") {
      this._mode = { kind: "idle" };
    }
  }

  private _openPage(pageId: Id): void {
    this.dispatchEvent(
      new CustomEvent("open-page", {
        detail: { pageId },
        bubbles: true,
        composed: true,
      }),
    );
  }

  private _onContextMenu(e: MouseEvent): void {
    if (this._lastPointerType === "touch") {
      e.preventDefault();
      return;
    }

    if (!this.editable) return;
    if (this._mode.kind !== "idle") return;

    e.preventDefault();
    e.stopPropagation();

    this._openContextMenuAt(
      { x: e.clientX, y: e.clientY },
      e.target as Element,
    );
  }

  private _openContextMenuAt(origin: Point, target: Element | null): void {
    const itemEl = target?.closest<SVGElement>("[data-item-id]");

    if (!itemEl) {
      this.selection.clear();
    } else if (!this.selection.has(itemEl.dataset["itemId"]!)) {
      this.selection.select(new Set<Id>([itemEl.dataset["itemId"]!]));
    }

    const contextMenuEvent = new CustomEvent("open-context-menu", {
      detail: {
        x: origin.x,
        y: origin.y,
      },
      bubbles: true,
      composed: true,
    });
    this.dispatchEvent(contextMenuEvent);
  }
}
