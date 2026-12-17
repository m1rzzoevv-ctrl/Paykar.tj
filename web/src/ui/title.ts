import { API_URL } from '../api';
import { LANGS } from '../i18n';
import type { Store } from '../store';
import { h, icon, kbd, thumbImg } from './dom';

export class TitleScreen {
  el: HTMLElement;
  private bar = h('i');
  private step = h('p', { class: 'sheet-step' });
  private load = h('div', { class: 'sheet-load' }, h('div', { class: 'sheet-bar' }, this.bar), this.step);
  private ready = h('div', { class: 'sheet-ready', hidden: true });
  private pics = h('div', { class: 'pp' });
  private stepKey = 'title.catalog';
  private progress = 0;

  constructor(
    private store: Store,
    private enter: () => void,
    private touch: boolean,
  ) {
    this.el = h('div', { class: 'title' });
    this.render();
  }

  setStep(key: string, progress: number) {
    this.stepKey = key;
    this.progress = progress;
    this.step.textContent = this.store.t(key);
    this.bar.style.transform = `scaleX(${progress})`;
  }

  setReady() {
    this.load.hidden = true;
    this.ready.hidden = false;
    this.renderReady();
    this.renderPics();
    this.ready.querySelector<HTMLElement>('.btn')?.focus();
  }

  leave() {
    this.el.classList.add('is-leaving');
    setTimeout(() => (this.el.hidden = true), 300);
  }

  render() {
    const t = this.store.t;
    const ctl = (keys: Node[], label: string) => h('div', { class: 'ctl tk' }, keys, h('span', null, t(label)));
    const rail = this.touch
      ? [ctl([icon('hand')], 'ctl.stick'), ctl([icon('hand')], 'ctl.drag'), ctl([icon('basket')], 'ctl.tap')]
      : [
          ctl(kbd('W', 'A', 'S', 'D'), 'ctl.walk'),
          ctl([icon('mouse')], 'ctl.look'),
          ctl([icon('hand')], 'ctl.take'),
          ctl(kbd('B'), 'ctl.basket'),
          ctl(kbd('F'), 'ctl.search'),
          ctl(kbd('M'), 'ctl.map'),
        ];
    this.el.replaceChildren(
      h('div', { class: 'title-lang' }, langSwitch(this.store)),
      h(
        'div',
        { class: 'hang' },
        h(
          'div',
          { class: 'poster' },
          h('h1', null, 'Paykar', h('small', null, '.tj')),
          h('span', { class: 'poster-3d' }, '3D'),
          h('div', { class: 'poster-pic' }, this.pics),
          h('p', { class: 'poster-band' }, t('title.band')),
        ),
        h('div', { class: 'sheet' }, h('p', { class: 'sheet-what' }, t('title.what')), this.load, this.ready),
      ),
      h('div', { class: 'title-rail' }, h('div', { class: 'rail' }, rail)),
    );
    this.setStep(this.stepKey, this.progress);
    if (!this.ready.hidden) this.renderReady();
    this.renderPics();
  }

  private renderReady() {
    const t = this.store.t;
    const n = this.store.count;
    this.ready.replaceChildren(
      h('button', { class: 'btn', type: 'button', onclick: () => this.enter() }, t('title.enter'), this.touch ? null : kbd('Enter')),
      ...(n ? [h('p', { class: 'sheet-kept' }, t('title.kept', { n }))] : []),
      h('p', { class: 'sheet-kept' }, t('title.demo')),
    );
  }

  // a few real products in the poster picture
  private renderPics() {
    const ps = this.store.products;
    if (!ps.length) return;
    const pick = [...ps].sort((a, b) => Number(!!b.oldPrice) - Number(!!a.oldPrice)).slice(0, 5);
    this.pics.replaceChildren(...pick.map((p, i) => {
      const img = thumbImg(this.store, p);
      img.style.setProperty('--drop', `${[6, -4, 0, -6, 4][i]}%`);
      return img;
    }));
  }
}

export function langSwitch(store: Store) {
  return h(
    'div',
    { class: 'lang', role: 'group', 'aria-label': 'Language' },
    LANGS.map((l) => h('button', { type: 'button', 'aria-pressed': String(store.lang === l.id), onclick: () => store.set('lang', l.id) }, l.label)),
  );
}

export function errorScreen(store: Store, why: string, detail: string, retry: (() => void) | null) {
  const t = store.t;
  return h(
    'div',
    { class: 'err', role: 'alert' },
    h(
      'div',
      { class: 'hang' },
      h(
        'div',
        { class: 'sheet' },
        h('p', { class: 'err-h' }, t('err.title')),
        h('p', { class: 'err-why' }, why),
        retry ? h('button', { class: 'btn', type: 'button', onclick: retry }, icon('reload'), t('err.retry')) : null,
        h('p', { class: 'err-detail' }, `${API_URL} · ${detail}`),
      ),
    ),
  );
}
