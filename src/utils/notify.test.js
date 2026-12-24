import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import toast, { Toaster } from 'react-hot-toast';
import { notify } from './notify';

global.IS_REACT_ACT_ENVIRONMENT = true;

// jsdom has no matchMedia; react-hot-toast asks it about reduced motion.
beforeAll(() => {
  if (!window.matchMedia) {
    window.matchMedia = () => ({
      matches: false,
      addListener() {},
      removeListener() {},
      addEventListener() {},
      removeEventListener() {},
    });
  }
});

const mounted = [];

function mountToaster() {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const reactRoot = createRoot(host);
  // eslint-disable-next-line testing-library/no-unnecessary-act -- react-dom's root.render, not Testing Library's
  act(() => {
    reactRoot.render(<Toaster />);
  });
  mounted.push({ host, reactRoot });
  return host;
}

afterEach(() => {
  while (mounted.length) {
    const { host, reactRoot } = mounted.pop();
    act(() => {
      reactRoot.unmount();
    });
    host.remove();
  }
  jest.restoreAllMocks();
});

describe('notify shows the text through the Toaster', () => {
  test('a single message appears in the DOM', () => {
    const host = mountToaster();
    act(() => {
      notify('تم الحفظ بنجاح');
    });
    expect(host.textContent).toContain('تم الحفظ بنجاح');
  });

  test('several parts are joined into one message', () => {
    const host = mountToaster();
    act(() => {
      notify('Saved', 'record 42');
    });
    expect(host.textContent).toContain('Saved record 42');
  });

  test('a multi-line message keeps every line', () => {
    const host = mountToaster();
    act(() => {
      notify('Missing:\nName\nDate');
    });
    expect(host.textContent).toContain('Missing:');
    expect(host.textContent).toContain('Name');
    expect(host.textContent).toContain('Date');
  });
});

describe('notify picks a tone from the wording', () => {
  test('error wording uses toast.error', () => {
    mountToaster();
    const err = jest.spyOn(toast, 'error');
    act(() => {
      notify('يرجى تعبئة الحقول المطلوبة');
    });
    expect(err).toHaveBeenCalledTimes(1);
  });

  test('saved wording uses toast.success', () => {
    mountToaster();
    const ok = jest.spyOn(toast, 'success');
    act(() => {
      notify('تم حفظ السجل');
    });
    expect(ok).toHaveBeenCalledTimes(1);
  });

  test('neutral wording uses neither', () => {
    mountToaster();
    const err = jest.spyOn(toast, 'error');
    const ok = jest.spyOn(toast, 'success');
    act(() => {
      notify('Report 42 opened');
    });
    expect(err).not.toHaveBeenCalled();
    expect(ok).not.toHaveBeenCalled();
  });

  test('notify.error forces the error tone whatever the wording', () => {
    mountToaster();
    const err = jest.spyOn(toast, 'error');
    act(() => {
      notify.error('Report 42 opened');
    });
    expect(err).toHaveBeenCalledTimes(1);
  });
});
