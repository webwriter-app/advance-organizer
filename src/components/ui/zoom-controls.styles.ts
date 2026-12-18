import { css } from "lit";

export const zoomControlsStyles = css`
  :host {
    display: flex;
    align-items: center;
    position: absolute;
    top: var(--sl-spacing-medium);
    right: var(--sl-spacing-medium);
    padding: var(--sl-spacing-3x-small);

    background-color: rgba(255, 255, 255, 0.9);
    border: var(--sl-panel-border-width) solid var(--sl-panel-border-color);
    border-radius: var(--sl-border-radius-large);

    color: var(--sl-color-neutral-700);
    font-size: var(--sl-font-size-large);
    -webkit-user-select: none;
    user-select: none;
  }

  sl-icon-button::part(base) {
    box-sizing: border-box;
    min-inline-size: 24px;
    min-block-size: 24px;
  }

  .zoom-level {
    min-width: 3rem;
    text-align: center;
    font-size: var(--sl-font-size-small);
    font-variant-numeric: tabular-nums;
    color: var(--sl-color-neutral-600);
  }

  @container (max-width: 480px) {
    :host {
      top: var(--sl-spacing-x-small);
      right: var(--sl-spacing-x-small);
    }

    .zoom-level,
    sl-divider {
      display: none;
    }
  }

  sl-divider {
    height: 1.25rem;
    --spacing: var(--sl-spacing-2x-small);
  }
`;
