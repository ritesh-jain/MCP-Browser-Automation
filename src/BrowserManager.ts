import { chromium, Browser, BrowserContext, Page } from 'playwright';
import fs from 'fs';
import path from 'path';
import { Viewport, BrowserOptions, LogEntry, NetworkEntry } from './types';

/**
 * BrowserManager is responsible for the lifecycle and orchestration of the Playwright browser.
 * It maintains state across tool calls to enable complex multi-step interactions.
 */
export class BrowserManager {
  private browser: Browser | null = null;
  private context: BrowserContext | null = null;
  private page: Page | null = null;
  private logs: LogEntry[] = [];
  private networkTraffic: NetworkEntry[] = [];

  /**
   * Initializes the browser instance if it doesn't exist.
   */
  async init(options: BrowserOptions = { viewport: { width: 1280, height: 720 } }) {
    if (this.browser) return;

    this.browser = await chromium.launch({ headless: true });
    this.context = await this.browser.newContext({
      viewport: options.viewport,
      isMobile: options.isMobile ?? false,
      hasTouch: options.hasTouch ?? false,
      userAgent: options.isMobile 
        ? 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1'
        : undefined
    });
    this.page = await this.context.newPage();

    this.setupInterceptors();
  }

  private setupInterceptors() {
    if (!this.page) return;

    this.page.on('console', msg => {
      this.logs.push({
        type: msg.type(),
        text: msg.text(),
        timestamp: new Date().toISOString()
      });
    });

    this.page.on('pageerror', error => {
      this.logs.push({
        type: 'PAGE_ERROR',
        text: error.message,
        timestamp: new Date().toISOString()
      });
    });

    this.page.on('request', request => {
      this.networkTraffic.push({
        type: 'request',
        method: request.method(),
        url: request.url(),
        timestamp: new Date().toISOString()
      });
    });

    this.page.on('response', response => {
      this.networkTraffic.push({
        type: 'response',
        status: response.status(),
        url: response.url(),
        timestamp: new Date().toISOString()
      });
    });
  }

  async navigate(url: string, options: BrowserOptions = {}) {
    if (!this.page) throw new Error('Browser not initialized. Call init() first.');
    
    if (options.viewport && this.page) {
      await this.page.setViewportSize(options.viewport);
    }
    
    await this.page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    return `Successfully navigated to ${url}`;
  }

  async captureScreenshot(name?: string) {
    if (!this.page) throw new Error('Browser not initialized');
    
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const filename = name ? `${name}-${timestamp}.png` : `screenshot-${timestamp}.png`;
    const screenshotsDir = path.join(process.cwd(), 'screenshots');
    const screenshotPath = path.join(screenshotsDir, filename);
    
    if (!fs.existsSync(screenshotsDir)) {
      fs.mkdirSync(screenshotsDir, { recursive: true });
    }
    
    await this.page.screenshot({ path: screenshotPath, fullPage: true });
    return {
      path: screenshotPath,
      message: `Screenshot saved to ${screenshotPath}`
    };
  }

  async getLogs(clear: boolean = false) {
    const currentLogs = [...this.logs];
    if (clear) this.logs = [];
    return currentLogs.length > 0 
      ? currentLogs.map(l => `[${l.timestamp}] [${l.type.toUpperCase()}] ${l.text}`).join('\n')
      : 'No logs recorded.';
  }

  async getNetworkTraffic(clear: boolean = false) {
    const traffic = [...this.networkTraffic];
    if (clear) this.networkTraffic = [];
    return JSON.stringify(traffic, null, 2);
  }

  async executeJS(script: string) {
    if (!this.page) throw new Error('Browser not initialized');
    const result = await this.page.evaluate(script);
    return JSON.stringify(result, null, 2);
  }

  async interact(type: 'click' | 'type' | 'fill' | 'select', selector: string, value?: string) {
    if (!this.page) throw new Error('Browser not initialized');
    
    switch (type) {
      case 'click':
        await this.page.click(selector);
        break;
      case 'type':
        await this.page.type(selector, value || '');
        break;
      case 'fill':
        await this.page.fill(selector, value || '');
        break;
      case 'select':
        await this.page.selectOption(selector, value || '');
        break;
      default:
        throw new Error(`Unsupported interaction type: ${type}`);
    }
    return `Successfully performed ${type} on ${selector}`;
  }

  async inspectElement(selector: string) {
    if (!this.page) throw new Error('Browser not initialized');
    
    const details = await this.page.evaluate((sel) => {
      const el = document.querySelector(sel);
      if (!el) return null;
      const htmlEl = el as HTMLElement;
      return {
        tagName: htmlEl.tagName,
        id: htmlEl.id,
        className: htmlEl.className,
        innerText: htmlEl.innerText,
        outerHTML: htmlEl.outerHTML,
        computedStyle: window.getComputedStyle(htmlEl).cssText
      };
    }, selector);
    
    return JSON.stringify(details, null, 2);
  }

  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
      this.context = null;
      this.page = null;
    }
  }
}
