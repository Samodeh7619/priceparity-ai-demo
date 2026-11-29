import assert from 'node:assert/strict';
import { afterEach, test, vi } from 'vitest';

// The real jsPDF builds the guide; only the browser download is replaced, so a test can read the PDF.
const saved = vi.hoisted(() => [] as Array<{ name: string; pages: number; content: string }>);
vi.mock('jspdf', async (importOriginal) => {
  const real = await importOriginal<typeof import('jspdf')>();
  class TestPDF extends real.jsPDF {
    constructor(...args: any[]) {
      super(...args);
      (this as any).save = (name: string) =>
        saved.push({ name, pages: this.getNumberOfPages(), content: this.output() });
    }
  }
  return { ...real, jsPDF: TestPDF };
});

import { downloadSubscriberGuide, SUBSCRIBER_GUIDE } from '../src/subscriberGuide';

afterEach(() => {
  saved.length = 0;
});

test('the guide gives the exact widget script tag and the price marker to paste', () => {
  assert.ok(SUBSCRIBER_GUIDE.includes('<script src="http://localhost:5000/api/widget"></script>'));
  assert.ok(SUBSCRIBER_GUIDE.includes('<span data-pp-price="100"></span>'));
});

test('the guide states the same tiers the server uses', () => {
  assert.ok(SUBSCRIBER_GUIDE.includes('LOW = 20% off, MID = 50% off, HIGH = 70% off. Use codes created in your own payment gateway.'));
  assert.ok(SUBSCRIBER_GUIDE.includes('NONE = normal price | LOW = 80% of base | MID = 50% of base | HIGH = 30% of base'));
});

test('downloading saves the whole guide as priceparity-subscriber-guide.pdf', () => {
  downloadSubscriberGuide();

  assert.equal(saved.length, 1);
  assert.equal(saved[0].name, 'priceparity-subscriber-guide.pdf');
  assert.ok(saved[0].content.includes('Support: support@example.com'), 'the last line should be in the PDF');
});

test('a guide longer than one page continues on a new page instead of running off the bottom', () => {
  downloadSubscriberGuide();
  assert.ok(saved[0].pages >= 2, `expected at least 2 pages, got ${saved[0].pages}`);
});
