(() => {
  const links = [...document.querySelectorAll('.press-filters a')];

  const items = [...document.querySelectorAll('.press-item')];
  const groups = [...document.querySelectorAll('.press-month')];
  const periods = document.querySelector('#pressPeriod');
  const searchInput = document.querySelector('#pressSearch');
  const searchClear = document.querySelector('#pressSearchClear');
  const moreWrap = document.querySelector('#pressMoreWrap');
  const moreBtn = document.querySelector('#pressMoreBtn');
  const emptyMsg = document.querySelector('#pressEmptyMsg');
  const back = document.querySelector('[data-return]');

  const scriptUrl = document.currentScript.src;
  const originals = new Map(items.map(item => [item, new URL(item.getAttribute("href"), document.baseURI).href]));
  const PAGE_SIZE = 12;
  let visibleLimit = PAGE_SIZE;

  const getParam = (k) => new URLSearchParams(location.search).get(k) || '';
  const topicKey = () => getParam('topic');

  const monthKey = () => getParam('month');

  function makeURL(path, topic, month) {
    const url = new URL(path, scriptUrl);
    url.search = "";
    if (topic && topic !== 'all') url.searchParams.set('topic', topic);
    if (month) url.searchParams.set('month', month);

    return url.href;
  }

  if (back) {
    const validTopic = [...document.querySelectorAll('.press-meta a')].some(
      (a) => new URL(a.href).searchParams.get('topic') === topicKey()
    );
    const timeEl = document.querySelector('.press-meta time');
    const month = timeEl ? timeEl.dateTime.slice(0, 7) : '';
    if (validTopic || month === monthKey()) {
      back.href = makeURL(
        'news',
        validTopic ? topicKey() : null,
        month === monthKey() ? month : null
      );
      back.textContent = 'К списку новостей';
    }
    return;
  }

  if (!items.length) return;

  const topicOK = (item, t) => !t || t === 'all' || (item.dataset.topics || '').split(' ').includes(t);

  const dateOK = (item, m) => !m || (item.querySelector('time')?.dateTime || '').startsWith(m);
  const queryOK = (item, q) => {
    if (!q) return true;
    const text = (item.dataset.search || item.querySelector('h3')?.textContent || '').toLowerCase();
    return text.includes(q);
  };

  const matches = (t, m, q) => items.some((item) => topicOK(item, t) && dateOK(item, m) && queryOK(item, q));

  const pluralRules = new Intl.PluralRules('ru');
  const pluralForms = { one: 'публикация', few: 'публикации', many: 'публикаций', other: 'публикации' };

  function display() {
    const activeTopicLink = links.find((a) => a.dataset.topic === topicKey()) || links[0];
    const topic = activeTopicLink ? activeTopicLink.dataset.topic : 'all';

    const q = searchInput ? searchInput.value.trim().toLowerCase() : '';

    if (searchClear) searchClear.hidden = !q;

    if (periods) {
      for (const opt of periods.options) {
        opt.disabled = !matches(topic, opt.value, q);
      }
    }
    const month = periods
      ? ([...periods.options].find((opt) => opt.value === monthKey() && !opt.disabled)?.value || '')
      : '';
    if (periods) {
      periods.value = month;
      const pv = document.querySelector('.period-value');
      if (pv && periods.selectedOptions[0]) pv.textContent = periods.selectedOptions[0].textContent;
    }

    links.forEach((a) => {
      if (a === activeTopicLink) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
      a.href = makeURL('news', a.dataset.topic, matches(a.dataset.topic, month, q) ? month : '');
    });


    let matchedCount = 0;
    let shownCount = 0;

    for (const item of items) {
      const ok = topicOK(item, topic) && dateOK(item, month) && queryOK(item, q);
      item.classList.remove('press-lead', 'press-compact', 'press-single');
      if (!ok) {
        item.hidden = true;
        continue;
      }
      matchedCount += 1;
      if (matchedCount > visibleLimit) {
        item.hidden = true;
        continue;
      }
      item.hidden = false;
      shownCount += 1;
      item.href = makeURL(originals.get(item), topic, month);
      if (shownCount === 1) {
        item.classList.add('press-lead');
        const img = item.querySelector('img');
        if (img) {
          img.loading = 'eager';
          img.fetchPriority = 'high';
        }
      }
    }

    for (const group of groups) {
      const shown = [...group.querySelectorAll('.press-item:not([hidden])')];
      const first = shown[0]?.classList.contains('press-lead');
      group.hidden = !shown.length;
      group.classList.toggle('press-opening', !!first);
      const rest = first ? shown.slice(1) : shown;
      rest.forEach((card, i) => {
        if (i === rest.length - 1 && i % 2 === 0) card.classList.add('press-single');
        else if (i % 4 === 1 || i % 4 === 2) card.classList.add('press-compact');
      });
    }

    if (moreWrap && moreBtn) {
      const remaining = Math.max(0, matchedCount - shownCount);
      moreWrap.hidden = remaining <= 0;
      if (remaining > 0) {
        moreBtn.textContent = `Показать еще (осталось ${remaining})`;
      }
    }

    if (emptyMsg) {
      emptyMsg.hidden = matchedCount > 0;
    }

    const live = document.querySelector('.press-live');
    if (live) {
      const label = activeTopicLink ? activeTopicLink.firstChild.textContent.trim() : 'Все новости';
      live.textContent = `${label}. ${matchedCount} ${pluralForms[pluralRules.select(matchedCount)]}`;
    }
  }

  const go = (href) => {
    visibleLimit = PAGE_SIZE;
    if (location.protocol === 'file:') {
      location.href = href;
      return;
    }
    if (location.href !== href) history.pushState(null, '', href);
    display();
  };

  links.forEach((a) =>
    a.addEventListener('click', (e) => {
      if (e.button || e.ctrlKey || e.shiftKey || e.altKey || e.metaKey) return;
      e.preventDefault();
      go(a.href);
    })
  );


  if (periods) {
    periods.addEventListener('change', () => go(makeURL('news', topicKey(), periods.value)));
  }

  if (searchInput) {
    searchInput.addEventListener('input', () => {
      visibleLimit = PAGE_SIZE;
      display();
    });
  }

  if (searchClear && searchInput) {
    searchClear.addEventListener('click', () => {
      searchInput.value = '';
      visibleLimit = PAGE_SIZE;
      display();
      searchInput.focus();
    });
  }

  if (moreBtn) {
    moreBtn.addEventListener('click', () => {
      visibleLimit += PAGE_SIZE;
      display();
    });
  }

  window.addEventListener('popstate', () => {
    visibleLimit = PAGE_SIZE;
    display();
  });
  display();
})();
