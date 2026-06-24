export type Viewport = {
  width: number;
  height: number;
};

export interface BrowserOptions {
  viewport?: Viewport;
  isMobile?: boolean;
  hasTouch?: boolean;
}

export interface InteractionRequest {
  type: 'click' | 'type' | 'fill' | 'select';
  selector: string;
  value?: string;
}

export interface ElementDetails {
  tagName: string;
  id: string;
  className: string;
  innerText: string;
  outerHTML: string;
  computedStyle: string;
}

export interface LogEntry {
  type: string;
  text: string;
  timestamp: string;
}

export interface NetworkEntry {
  type: 'request' | 'response';
  method?: string;
  url: string;
  status?: number;
  timestamp: string;
}
