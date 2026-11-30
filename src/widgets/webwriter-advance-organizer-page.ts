import { html, type TemplateResult } from "lit";
import { LitElementWw } from "@webwriter/lit";
import {
  customElement,
  property,
  queryAssignedElements,
} from "lit/decorators.js";
import { styles } from "./webwriter-advance-organizer-page.styles";

/**
 * The detail page of one concept in a `<webwriter-advance-organizer>`: flow content (headings,
 * paragraphs, lists, images, media, other widgets) that readers see when they open that concept.
 * It is only valid as a direct child of the organizer, with `node-id` set to the `id` of a node in
 * the organizer's data block; one page per node.
 *
 * The page stays hidden until its concept is opened, and then replaces the map below a header
 * with the page number and the concept label. Printing shows all pages after the map. In the
 * editor, adding a page to a concept in the toolbar creates the element, and deleting the
 * concept removes its page.
 *
 * @slot - The page content.
 */
@customElement("webwriter-advance-organizer-page")
export class WebwriterAdvanceOrganizerPage extends LitElementWw {
  /**
   * Required: the `id` of the organizer node this page belongs to, e.g. `node-id="sun"`; that
   * node then shows a badge that opens the page. A page whose `node-id` matches no node is never
   * shown and gets removed.
   */
  @property({ type: String, attribute: "node-id", reflect: true })
  accessor nodeId: string | null = null;

  /** @internal */
  @queryAssignedElements({ flatten: true })
  accessor assignedElements!: Element[];

  static override styles = styles;

  protected override render(): TemplateResult {
    return html`<slot></slot>`;
  }
}
