/**
 * RapidShift Embeds Web Components
 * Style-isolated Custom Elements using Shadow DOM.
 */

export const WIDGETS = [
  "due-banner",
  "billing-summary",
  "next-due-countdown",
  "invoice-list",
  "invoice-history",
  "invoice-detail",
  "payment-history",
  "contract-card",
  "server-status",
  "process-list",
  "process-card",
  "metrics-chart",
  "uptime-badge",
  "domain-status",
  "ssl-expiry",
  "ticket-widget",
  "ticket-thread",
  "vault-secret",
  "analytics-overview",
  "analytics-chart",
  "top-pages",
  "web-vitals",
  "releases-list",
  "status-page",
  "client-dashboard",
] as const;

export type WidgetType = (typeof WIDGETS)[number];

export class RslWidgetElement extends HTMLElement {
  static get observedAttributes() {
    return ["api-key", "data-api-key", "token", "data-token", "theme", "accent", "endpoint", "client-id", "data-client-id"];
  }

  protected widgetName: string = "client-dashboard";
  protected shadow: ShadowRoot;
  public iframeEl: HTMLIFrameElement | null = null;

  constructor() {
    super();
    this.shadow = this.attachShadow({ mode: "open" });
  }

  connectedCallback() {
    this.render();
  }

  attributeChangedCallback(name: string, oldVal: string | null, newVal: string | null) {
    if (oldVal !== newVal && this.isConnected) {
      this.render();
    }
  }

  public setWidgetName(name: string) {
    this.widgetName = name;
  }

  protected render() {
    const apiKey = this.getAttribute("api-key") || this.getAttribute("data-api-key") || "";
    const token = this.getAttribute("token") || this.getAttribute("data-token") || "";
    const clientId = this.getAttribute("client-id") || this.getAttribute("data-client-id") || "";
    const theme = this.getAttribute("theme") || "dark";
    const accent = this.getAttribute("accent") || "#2563eb";
    const endpoint = (
      this.getAttribute("endpoint") ||
      (window as any).RSL_EMBED_ENDPOINT ||
      window.location.origin
    ).replace(/\/+$/, "");

    const isDark = theme !== "light";
    const params = new URLSearchParams();
    if (apiKey) params.set("apiKey", apiKey);
    if (token) params.set("token", token);
    if (clientId) params.set("clientId", clientId);
    if (theme) params.set("theme", theme);
    if (accent) params.set("accent", accent);

    const iframeSrc = `${endpoint}/embed/${encodeURIComponent(this.widgetName)}?${params.toString()}`;

    this.shadow.innerHTML = `
      <style>
        :host {
          display: block;
          font-family: system-ui, -apple-system, sans-serif;
          color-scheme: ${isDark ? "dark" : "light"};
          width: 100%;
          margin: 0;
          padding: 0;
        }
        iframe {
          width: 100%;
          height: 220px;
          border: none;
          border-radius: 16px;
          background: transparent;
          display: block;
          overflow: hidden;
          transition: height 160ms cubic-bezier(0.23, 1, 0.32, 1);
        }
        @media (prefers-reduced-motion: reduce) {
          iframe {
            transition: none;
          }
        }
      </style>
      <iframe
        src="${iframeSrc}"
        title="RapidShift ${this.widgetName} Widget"
        allowtransparency="true"
        loading="lazy"
        scrolling="no"
        allow="clipboard-write"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
      ></iframe>
    `;
    this.iframeEl = this.shadow.querySelector("iframe");
  }
}

// Auto-register all custom elements and auto-resize listener if running in browser
if (typeof window !== "undefined" && typeof customElements !== "undefined") {
  for (const widget of WIDGETS) {
    const tagName = `rsl-${widget}`;
    if (!customElements.get(tagName)) {
      class SpecificWidgetElement extends RslWidgetElement {
        constructor() {
          super();
          this.setWidgetName(widget);
        }
      }
      customElements.define(tagName, SpecificWidgetElement);
    }
  }

  if (!(window as any).__RSL_EMBED_RESIZE_BOUND) {
    (window as any).__RSL_EMBED_RESIZE_BOUND = true;
    window.addEventListener("message", (event: MessageEvent) => {
      if (!event?.data || event.data.type !== "rsl-embed-resize") return;
      const newHeight = Math.ceil(Number(event.data.height));
      if (!newHeight || newHeight < 60) return;

      for (const widget of WIDGETS) {
        const nodes = document.querySelectorAll<RslWidgetElement>(`rsl-${widget}`);
        nodes.forEach((node) => {
          if (node.iframeEl && node.iframeEl.contentWindow === event.source) {
            node.iframeEl.style.height = `${newHeight}px`;
          }
        });
      }
    });
  }
}
