import { css } from "lit";

export const canvasStyles = css`
  :host {
    display: block;
    position: relative;
    width: 100%;
    height: var(--ao-height, 600px);
    min-height: 240px;
  }

  .image-error {
    position: absolute;
    inset-block-start: 0;
    inset-inline: 8px;
    background: Canvas;
    color: CanvasText;
    padding: 0.4em;
    border: 1px solid currentColor;
    overflow-wrap: anywhere;
    pointer-events: none;
  }

  :host(.resizing),
  :host(.resizing) * {
    cursor: var(--ao-resize-cursor, default) !important;
  }

  svg {
    -webkit-user-select: none;
    user-select: none;
    -webkit-touch-callout: none;
  }

  svg:focus {
    outline: none;
  }

  .node:focus {
    outline: none;
  }

  .node:focus-visible .shape {
    outline: 3px solid var(--ao-selection-color, var(--ww-theme-accent-1, #3b82f6));
    outline-offset: 3px;
  }

  ao-zoom-controls {
    z-index: 10;
  }

  .empty-hint {
    position: absolute;
    inset: 0;
    display: grid;
    place-items: center;
    padding: 16px;
    text-align: center;
    font-family: var(--sl-font-sans, sans-serif);
    color: var(--sl-color-neutral-500);
    -webkit-user-select: none;
    user-select: none;
    pointer-events: none;
  }

  ao-drag-overlay {
    z-index: 20;
  }

  .edge .label-content {
    pointer-events: auto;
  }

  .label-editor {
    outline: none;
    cursor: text;
    pointer-events: auto;
    -webkit-user-select: text;
    user-select: text;
    -webkit-touch-callout: default;
  }

  :host(:not([editable])) .node.has-page,
  .badge {
    cursor: pointer;
  }

  /* Readers cannot use these, so a drag that starts on them pans the view. */
  :host(:not([editable])) .node:not(.has-page),
  :host(:not([editable])) .edges,
  :host(:not([editable])) .images {
    pointer-events: none;
  }

  .resize-handle-target {
    pointer-events: none;
  }

  @media (pointer: coarse) {
    .resize-handle-target {
      pointer-events: all;
    }
  }

  .touch-indicator rect {
    transform-box: fill-box;
    transform-origin: center;
    animation: ao-touch-indicator-in 200ms ease-out;
    transition:
      transform 100ms ease-out,
      opacity 100ms ease-out;
  }

  .touch-indicator.hidden rect {
    transform: scale(0.4);
    opacity: 0;
  }

  @keyframes ao-touch-indicator-in {
    from {
      transform: scale(0.4);
      opacity: 0;
    }
    to {
      transform: scale(1);
      opacity: 1;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .touch-indicator rect {
      animation: none;
    }
  }
`;

export const labelStyles = css`
  .label-fo {
    overflow: visible;
    pointer-events: none;
  }

  .label-wrap {
    width: 100%;
    height: 100%;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
  }

  .label-content {
    max-width: 100%;
    text-align: center;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    -webkit-user-select: none;
    user-select: none;
  }

  .edge .label-content {
    background-color: rgba(255, 255, 255, 0.8);
    border-radius: 4px;
    padding: 2px 6px;
  }
`;
