<script>
  /*
   * The site header, ported from the approved prototype (DELIVERY/redesign/topbar-charcoal-rail,
   * site.js L6 to 183 and the header rules of site.css).
   *
   * At 62rem and wider it is a light top bar: About, Tools and Notes open charcoal panels on a click,
   * one at a time. Below 62rem one Menu button opens the same nav as a maroon rail on the right edge,
   * which closes on a tap beside it, on Escape, on a swipe to the right and when keyboard focus leaves
   * the header. There the header leaves as the reader scrolls down and comes back on the first scroll
   * up. Without JavaScript the nav shows in the page flow on phones and the top-bar menus open on
   * hover or keyboard focus.
   */
  import { onMount, untrack } from 'svelte';
  import { MediaQuery } from 'svelte/reactivity';
  import { afterNavigate } from '$app/navigation';
  import { page } from '$app/state';
  import { resolve } from '$app/paths';
  import { site } from '#lib/data/site.js';
  import { ariaCurrent } from '#lib/nav.js';
  import { ChevronDown, Moon, Sun } from '#lib/icons.js';
  import Logo from '#lib/components/Logo.svelte';
  import Icon from '#lib/components/Icon.svelte';

  const THEME_KEY = 'tbrg-theme';
  const desktop = new MediaQuery('min-width: 62rem');
  const phone = new MediaQuery('max-width: 61.99rem');

  let routeId = $derived(page.route.id);
  // The group that holds the current page: its button is marked, and it starts open in the rail.
  let currentGroup = $derived(
    site.nav.find((item) => item.items?.some((link) => ariaCurrent(routeId, link.href)))?.id ?? null
  );

  let railOpen = $state(false);
  let railInstant = $state(false);
  /** @type {string | null} one group open at most, at either width */
  let openId = $state(null);
  let groupsInstant = $state(false);
  /** @type {Record<string, boolean>} groups whose rail links are clipped while they open or close */
  let moving = $state({});
  let hidden = $state(false);
  let stuck = $state(false);
  let swiping = $state(false);
  let dragging = $state(false);
  let dark = $state(false);

  /** @type {HTMLElement} */
  let header;
  /** @type {HTMLElement} */
  let nav;
  /** @type {HTMLButtonElement} */
  let menuBtn;

  /** @type {Record<string, ReturnType<typeof setTimeout>>} */
  const movingTimers = {};

  /**
   * @param {string} id
   * @param {boolean} open
   * @param {boolean} instant
   */
  function setGroup(id, open, instant) {
    groupsInstant = instant;
    // In the rail a group's links are clipped while it opens or closes, and only then, so focus outlines show.
    if (!instant) {
      moving[id] = true;
      clearTimeout(movingTimers[id]);
      movingTimers[id] = setTimeout(() => (moving[id] = false), 220);
    }
    if (open) openId = id;
    else if (openId === id) openId = null;
  }

  /**
   * @param {string | null} except
   * @param {boolean} instant
   */
  function closeGroups(except, instant) {
    if (openId !== null && openId !== except) setGroup(openId, false, instant);
  }

  /**
   * Opens or closes the rail. A rail opened or closed from the keyboard does not slide.
   * @param {boolean} open
   * @param {boolean} instant
   */
  function setMenu(open, instant) {
    railInstant = instant;
    railOpen = open;
    if (!open) {
      closeGroups(null, true);
      return;
    }
    // The group that holds the current page starts open, and only that group: a top-bar panel left open
    // when the window narrowed below 62rem closes.
    closeGroups(currentGroup, true);
    if (currentGroup) setGroup(currentGroup, true, true);
  }

  /** @param {MouseEvent} e */
  function toggleMenu(e) {
    setMenu(!railOpen, e.detail === 0);
  }

  /**
   * A click with detail 0 comes from the keyboard. On the top bar, moving from one open menu to the next
   * shows the next one at once: only the first menu of a visit to the bar animates.
   * @param {MouseEvent} e
   * @param {string} id
   */
  function toggleGroup(e, id) {
    const switching = desktop.current && openId !== null && openId !== id;
    const instant = e.detail === 0 || switching;
    closeGroups(id, instant);
    setGroup(id, openId !== id, instant);
  }

  /*
   * A press moves focus before its click arrives: at mousedown for a mouse or pen, and after the finger lifts
   * for touch. While a press is under way, focus leaving a top-bar group does not close it, and the click that
   * follows decides: the next menu's button switches at once, and a click elsewhere fades the panel out. This
   * departs on purpose from a line-by-line port: the prototype closes the group on that focus move, so its
   * switch fades in and a click on a control outside the panel closes it at once.
   */
  let pressing = false;

  /**
   * Tabbing out of a top-bar menu closes it at once. Groups in the rail stay as they are.
   * @param {FocusEvent & { currentTarget: HTMLElement }} e
   * @param {string} id
   */
  function leaveGroup(e, id) {
    if (railOpen || pressing) return;
    const to = /** @type {Node | null} */ (e.relatedTarget);
    if (to && !e.currentTarget.contains(to) && openId === id) setGroup(id, false, true);
  }

  // A press on the page beside the open rail: focus stays where it is, and the click that follows closes the rail.
  let tapOutside = false;

  /** @param {EventTarget | null} target */
  function outsideRail(target) {
    if (!railOpen || !(target instanceof Element)) return false;
    return !target.closest('#site-nav') && !target.closest('[data-menu-toggle]');
  }

  /** @param {FocusEvent} e */
  function leaveHeader(e) {
    const to = /** @type {Node | null} */ (e.relatedTarget);
    if (railOpen && !tapOutside && to && !header.contains(to)) setMenu(false, true);
  }

  // Theme switch: no animation, it is used repeatedly. The label stays "Dark theme"; the pressed state
  // says whether it is on, and the moon and sun swap in the style sheet.
  function toggleTheme() {
    const root = document.documentElement;
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    // The whole page changes at once: the short colour fades of buttons are held back for this one change.
    root.classList.add('theme-switching');
    root.dataset.theme = next;
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
    try {
      localStorage.setItem(THEME_KEY, next);
    } catch {
      /* storage can be unavailable in private mode */
    }
    dark = next === 'dark';
  }

  // On a phone the header leaves as the reader scrolls down and comes back on the first scroll up. It stays
  // while the rail is open, and keyboard focus entering it brings it back.
  let lastY = 0;
  let travel = 0;
  let ticking = false;

  function onScroll() {
    ticking = false;
    const y = Math.max(0, window.scrollY);
    stuck = phone.current && y > 0;
    const dy = y - lastY;
    lastY = y;
    if (!phone.current || railOpen) {
      hidden = false;
      travel = 0;
      return;
    }
    // Distance counts in one direction at a time, so a finger that wobbles does not flick the header.
    if ((dy > 0 && travel < 0) || (dy < 0 && travel > 0)) travel = 0;
    travel += dy;
    if (y <= header.offsetHeight || travel < -12) hidden = false;
    else if (travel > 12) hidden = true;
  }

  onMount(() => {
    dark = document.documentElement.dataset.theme === 'dark';
    lastY = window.scrollY;

    /** @param {PointerEvent} e */
    const onPointerDownCapture = (e) => {
      tapOutside = outsideRail(e.target);
      // Only a primary press is followed by a click.
      pressing = e.button === 0;
    };
    // A touch moves focus after the finger lifts, so for touch the click clears the flag.
    /** @param {PointerEvent} e */
    const onPointerUpCapture = (e) => {
      if (e.pointerType !== 'touch') pressing = false;
    };
    const onPointerCancelCapture = () => {
      pressing = false;
    };
    /** @param {MouseEvent} e */
    const onMouseDownCapture = (e) => {
      if (tapOutside) e.preventDefault();
    };
    const onKeyDownCapture = () => {
      tapOutside = false;
      pressing = false;
    };
    // With the rail open, a tap on the page beside it only closes the rail, as a tap on a dimming layer
    // would. This listener runs before the router, so the link or button under the finger is not followed.
    /** @param {MouseEvent} e */
    const onClickCapture = (e) => {
      tapOutside = false;
      pressing = false;
      if (!outsideRail(e.target)) return;
      e.preventDefault();
      e.stopPropagation();
      setMenu(false, false);
    };
    // A click anywhere outside the top-bar menus closes the open one, with its fade.
    /** @param {MouseEvent} e */
    const onClick = (e) => {
      if (railOpen) return;
      if (!(e.target instanceof Element) || !e.target.closest('[data-group]')) closeGroups(null, false);
    };
    /** @param {KeyboardEvent} e */
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      if (railOpen) {
        setMenu(false, true);
        menuBtn.focus();
        return;
      }
      const id = openId;
      if (id === null) return;
      setGroup(id, false, true);
      const btn = /** @type {HTMLButtonElement | null} */ (header.querySelector(`[aria-controls="m-${id}"]`));
      btn?.focus();
    };
    const onWindowScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(onScroll);
    };

    /* Swipe to close the rail. It follows a finger or pen to the right, and closes when let go past 30% of
       its width or after a flick faster than 0.11px/ms; a shorter drag lets it slide back. Dragged to the
       left it gives less and less. The swipe starts after 10px of sideways movement, so scrolling inside
       the rail still works. */
    /** @type {{ id: number, x: number, y: number, start: number, on: boolean, ox: number, off: number } | null} */
    let swipe = null;
    let swipedAt = -1e9;
    /** @param {PointerEvent} e */
    const onSwipeStart = (e) => {
      // A second finger is ignored, so the rail does not jump to it.
      if (!railOpen || e.pointerType === 'mouse' || swipe) return;
      swipe = { id: e.pointerId, x: e.clientX, y: e.clientY, start: performance.now(), on: false, ox: 0, off: 0 };
    };
    /** @param {PointerEvent} e */
    const onSwipeMove = (e) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const dx = e.clientX - swipe.x;
      const dy = e.clientY - swipe.y;
      if (!swipe.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) {
          swipe = null;
          return;
        }
        if (Math.abs(dx) <= 10) return;
        swipe.on = true;
        swipe.ox = e.clientX;
        try {
          nav.setPointerCapture(e.pointerId);
        } catch {
          /* the pointer may already be gone */
        }
        dragging = true;
        swiping = true;
      }
      swipe.off = e.clientX - swipe.ox;
      const x = swipe.off >= 0 ? swipe.off : -16 * (1 - Math.exp(swipe.off / 64));
      nav.style.transform = `translateX(${x}px)`;
    };
    /** @param {PointerEvent} e */
    const onSwipeEnd = (e) => {
      if (!swipe || e.pointerId !== swipe.id) return;
      const s = swipe;
      swipe = null;
      if (!s.on) return;
      swipedAt = performance.now();
      const velocity = (e.clientX - s.x) / Math.max(1, swipedAt - s.start);
      const close = e.type === 'pointerup' && s.off > 0 && (s.off > 0.3 * nav.offsetWidth || velocity > 0.11);
      // The rail leaves, or slides back, from where the finger let go.
      dragging = false;
      swiping = false;
      nav.style.transform = '';
      if (!close) return;
      const focused = nav.contains(document.activeElement);
      setMenu(false, false);
      if (focused) menuBtn.focus();
    };
    // A link under the finger at the end of a swipe is not followed.
    /** @param {MouseEvent} e */
    const onNavClickCapture = (e) => {
      if (performance.now() - swipedAt < 400) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('pointerdown', onPointerDownCapture, true);
    document.addEventListener('pointerup', onPointerUpCapture, true);
    document.addEventListener('pointercancel', onPointerCancelCapture, true);
    document.addEventListener('mousedown', onMouseDownCapture, true);
    document.addEventListener('keydown', onKeyDownCapture, true);
    document.addEventListener('click', onClickCapture, true);
    document.addEventListener('click', onClick);
    document.addEventListener('keydown', onKeyDown);
    window.addEventListener('scroll', onWindowScroll, { passive: true });
    nav.addEventListener('pointerdown', onSwipeStart);
    nav.addEventListener('pointermove', onSwipeMove);
    nav.addEventListener('pointerup', onSwipeEnd);
    nav.addEventListener('pointercancel', onSwipeEnd);
    nav.addEventListener('click', onNavClickCapture, true);

    return () => {
      document.removeEventListener('pointerdown', onPointerDownCapture, true);
      document.removeEventListener('pointerup', onPointerUpCapture, true);
      document.removeEventListener('pointercancel', onPointerCancelCapture, true);
      document.removeEventListener('mousedown', onMouseDownCapture, true);
      document.removeEventListener('keydown', onKeyDownCapture, true);
      document.removeEventListener('click', onClickCapture, true);
      document.removeEventListener('click', onClick);
      document.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('scroll', onWindowScroll);
      nav.removeEventListener('pointerdown', onSwipeStart);
      nav.removeEventListener('pointermove', onSwipeMove);
      nav.removeEventListener('pointerup', onSwipeEnd);
      nav.removeEventListener('pointercancel', onSwipeEnd);
      nav.removeEventListener('click', onNavClickCapture, true);
      for (const timer of Object.values(movingTimers)) clearTimeout(timer);
    };
  });

  // When the phone query changes, show the header, then measure again. This also runs once on mount.
  $effect(() => {
    phone.current;
    untrack(() => {
      hidden = false;
      onScroll();
    });
  });

  // The window widened past 62rem with the rail open: close it at once, or its open group would show
  // as an open top-bar panel.
  $effect(() => {
    if (desktop.current && untrack(() => railOpen)) setMenu(false, true);
  });

  // The prototype reloads on every link and so ends each visit with every menu closed and nothing moving.
  afterNavigate(() => {
    if (railOpen) setMenu(false, true);
    else closeGroups(null, true);
    // The click that led here may have started a panel fade-out; it ends at once, so no panel shows over the new page.
    groupsInstant = true;
    hidden = false;
    lastY = window.scrollY;
    travel = 0;
    stuck = phone.current && Math.max(0, window.scrollY) > 0;
  });
</script>

<header
  class="site-header"
  class:is-open={railOpen}
  class:is-hidden={hidden}
  class:is-stuck={stuck}
  class:is-swiping={swiping}
  data-header
  data-instant={railInstant ? '' : undefined}
  bind:this={header}
  onfocusin={() => (hidden = false)}
  onfocusout={leaveHeader}
>
  <div class="site-header__in">
    <div class="bar">
      <a class="brand" href={resolve('/')} aria-label="{site.name}, {site.fullName}, home">
        <Logo height={24} />
        <span class="brand__name">{site.fullName}</span>
      </a>
      <button
        type="button"
        class="btn menu-toggle"
        data-menu-toggle
        aria-expanded={railOpen}
        aria-controls="site-nav"
        bind:this={menuBtn}
        onclick={toggleMenu}>{railOpen ? 'Close' : 'Menu'}</button
      >
    </div>

    <nav id="site-nav" class="nav" class:is-dragging={dragging} aria-label="Primary" bind:this={nav}>
      <ul class="groups">
        {#each site.nav as item (item.id)}
          {#if item.items}
            <li
              class="group"
              class:is-open={openId === item.id}
              class:is-moving={moving[item.id]}
              data-group
              data-instant={groupsInstant ? '' : undefined}
              onfocusout={(e) => leaveGroup(e, item.id)}
            >
              <p class="group__title" id="g-{item.id}">{item.label}</p>
              <button
                type="button"
                class="group__btn"
                data-group-btn
                aria-expanded={openId === item.id}
                aria-controls="m-{item.id}"
                aria-current={currentGroup === item.id ? 'true' : undefined}
                onclick={(e) => toggleGroup(e, item.id)}
              >
                {item.label}<Icon icon={ChevronDown} size={16} />
              </button>
              <ul class="menu" id="m-{item.id}" aria-labelledby="g-{item.id}">
                {#each item.items as link (link.href)}
                  <li>
                    <a href={resolve(link.href)} aria-current={ariaCurrent(routeId, link.href)}>{link.label}</a>
                  </li>
                {/each}
              </ul>
            </li>
          {:else}
            <li class="group group--link">
              <a
                class="group__link"
                class:group__link--home={item.id === 'home'}
                href={resolve(item.href)}
                aria-current={ariaCurrent(routeId, item.href)}>{item.label}</a
              >
            </li>
          {/if}
        {/each}
      </ul>
      <div class="nav__tools">
        <button
          type="button"
          class="theme-toggle"
          data-theme-toggle
          aria-label="Dark theme"
          aria-pressed={dark}
          onclick={toggleTheme}
        >
          <Icon icon={Moon} size={20} class="icon-moon" />
          <Icon icon={Sun} size={20} class="icon-sun" />
        </button>
        <a
          class="btn btn--primary"
          href={resolve(site.cta.href)}
          aria-current={ariaCurrent(routeId, site.cta.href)}>{site.cta.label}</a
        >
      </div>
    </nav>
  </div>
</header>

<style>
  /* Shared by both widths. */
  .brand {
    display: inline-flex;
    align-items: center;
    gap: 0.85rem;
    text-decoration: none;
  }
  .brand__name {
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.3;
  }
  .group__title {
    font-size: 1.0625rem;
    font-weight: 600;
  }
  .group__btn {
    display: none;
  }
  .menu a {
    display: block;
    padding-block: 0.3rem;
    font-size: 1.0625rem;
    line-height: 1.35;
    text-decoration: none;
  }
  .menu a[aria-current] {
    font-weight: 600;
    text-decoration-line: underline;
    text-decoration-thickness: 3px;
  }
  /* Home and Data are plain links in the menu, set like the group titles beside them. */
  .group__link {
    display: block;
    padding-block: 0.3rem;
    font-size: 1.0625rem;
    font-weight: 600;
    line-height: 1.35;
    text-decoration: none;
  }
  .group__link[aria-current]:not(.group__link--home) {
    text-decoration-line: underline;
    text-decoration-thickness: 3px;
    text-underline-offset: 0.2em;
  }
  .nav__tools {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1.25rem;
  }
  .theme-toggle {
    display: inline-grid;
    place-items: center;
    width: 2.75rem;
    min-height: 2.75rem;
    padding: 0;
    border: 0;
    border-radius: 4px;
    background: none;
    color: inherit;
    cursor: pointer;
    font: inherit;
  }
  .group__btn,
  .group__link,
  .theme-toggle,
  .menu a {
    transition:
      background-color 100ms ease,
      border-color 100ms ease,
      color 100ms ease,
      transform 160ms var(--ease-out);
  }
  .theme-toggle:active,
  .group__btn:active {
    transform: scale(0.97);
  }
  :global(:root[data-theme='dark']) .theme-toggle :global(.icon-moon),
  :global(:root:not([data-theme='dark'])) .theme-toggle :global(.icon-sun) {
    display: none;
  }

  /* Without JavaScript the theme switch cannot work and the phone menu is always open. */
  :global(html:not(.js)) .menu-toggle,
  :global(html:not(.js)) .theme-toggle {
    display: none;
  }

  /* Below 62rem. */
  @media (max-width: 61.99rem) {
    .site-header__in {
      width: min(100% - 2 * var(--gutter), var(--max));
      margin-inline: auto;
    }
    .bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
      min-height: 4.5rem;
    }
    .brand__name {
      display: none;
    }
    .menu-toggle {
      min-height: 2.75rem;
      padding: 0.4rem 1rem;
    }
    .nav {
      display: none;
      padding-block: 0.5rem 2rem;
    }
    :global(html:not(.js)) .nav {
      display: block;
    }
    .groups {
      display: grid;
      gap: 1.5rem 2rem;
      grid-template-columns: repeat(auto-fit, minmax(11rem, 1fr));
    }
    .group__title {
      margin-bottom: 0.25rem;
    }
    .menu a {
      padding-block: 0.5rem;
    }
    .menu a,
    .group__link {
      margin-inline: -0.6rem;
      padding-inline: 0.6rem;
      border-radius: 4px;
    }
    .nav__tools {
      margin-top: 1.5rem;
    }

    /* With JavaScript the header sticks to the top. It leaves as the reader scrolls down and comes back
       on the first scroll up, in 160ms and 220ms. While the page runs under it, a 1px line in the
       secondary text colour marks its lower edge. */
    :global(html.js) {
      scroll-padding-top: 5rem;
    }
    :global(html.js) .site-header {
      position: sticky;
      top: 0;
      z-index: 40;
      background: var(--bg);
      transition: transform 220ms var(--ease-out);
    }
    :global(html.js) .site-header.is-hidden {
      transform: translateY(-100%);
      transition-duration: 160ms;
    }
    :global(html.js) .site-header::after {
      content: '';
      position: absolute;
      left: 0;
      right: 0;
      bottom: 0;
      height: 1px;
      background: var(--text-2);
      visibility: hidden;
    }
    :global(html.js) .site-header.is-stuck::after {
      visibility: visible;
    }
    /* The rail follows a finger to the right and closes when let go. Dragged to the left it gives a
       little; the gap it opens at the screen edge takes the rail's colour. */
    :global(html.js) .site-header.is-swiping::before {
      content: '';
      position: absolute;
      top: 100%;
      right: 0;
      width: 2rem;
      height: calc(100dvh - 4.5rem);
      background: var(--accent);
    }

    /* The rail: 16rem wide, hanging from the header on the right edge, in the accent colour. It slides
       in over 280ms and leaves in 200ms; opened from the keyboard it appears at once. It must be
       display: none while closed, or the off-screen rail widens the page. */
    :global(html.js) .nav {
      position: absolute;
      top: 100%;
      right: 0;
      display: none;
      width: min(16rem, 100vw - 3rem);
      min-height: calc(100dvh - 4.5rem);
      max-height: calc(100dvh - 4.5rem);
      padding: 1rem 1.25rem 2rem;
      overflow-y: auto;
      overscroll-behavior: contain;
      touch-action: pan-y pinch-zoom;
      --surface: var(--accent);
      --surface-text: var(--accent-text);
      --surface-text-2: var(--accent-text);
      --on-surface-btn: var(--accent-text);
      --on-surface-btn-text: var(--accent);
      --text: var(--surface-text);
      --text-2: var(--surface-text-2);
      --focus: var(--surface-text);
      --hover-bg: var(--surface-text);
      --hover-text: var(--surface);
      --panel-hover-bg: var(--surface-text);
      --panel-hover-text: var(--surface);
      --panel-btn-hover-bg: var(--surface-text);
      --panel-btn-hover-text: var(--surface);
      background: var(--surface);
      color: var(--surface-text);
      box-shadow: var(--menu-shadow);
      transform: translateX(100%);
      transition:
        transform 200ms var(--ease-out),
        display 200ms allow-discrete;
    }
    :global(html.js) .site-header.is-open .nav {
      display: block;
      transform: none;
      transition:
        transform 280ms var(--ease-drawer),
        display 280ms allow-discrete;
    }
    :global(html.js) .site-header[data-instant] .nav,
    :global(html.js) .site-header.is-open .nav.is-dragging {
      transition: none;
    }

    :global(html.js) .groups {
      display: block;
    }
    :global(html.js) .group + .group {
      margin-top: 0.25rem;
    }
    :global(html.js) .group__title {
      display: none;
    }
    :global(html.js) .group__btn {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.75rem;
      width: calc(100% + 1.2rem);
      min-height: 2.75rem;
      margin-inline: -0.6rem;
      padding: 0.4rem 0.6rem;
      border: 0;
      border-radius: 4px;
      background: none;
      color: inherit;
      cursor: pointer;
      font: inherit;
      font-size: 1.0625rem;
      font-weight: 600;
      line-height: 1.35;
      text-align: left;
    }
    /* A group opens over 200ms, its links fading in as its arrow turns, and closes in 150ms. Opened from
       the keyboard, it changes at once. The links are clipped only while the group moves. */
    :global(html.js) .group[data-group] {
      display: grid;
      grid-template-rows: auto 0fr;
      transition: grid-template-rows 150ms var(--ease-out);
    }
    :global(html.js) .group[data-group].is-open {
      grid-template-rows: auto 1fr;
      transition-duration: 200ms;
    }
    :global(html.js) .group__btn :global(svg) {
      transition: transform 150ms var(--ease-out);
    }
    :global(html.js) .group.is-open .group__btn :global(svg) {
      transform: rotate(180deg);
      transition-duration: 200ms;
    }
    :global(html.js) .menu {
      display: block;
      min-height: 0;
      padding-left: 1rem;
      visibility: hidden;
      opacity: 0;
      transition:
        opacity 150ms var(--ease-out),
        visibility 0s linear 150ms;
    }
    :global(html.js) .group.is-open .menu {
      visibility: visible;
      opacity: 1;
      transition:
        opacity 200ms var(--ease-out),
        visibility 0s;
    }
    :global(html.js) .group.is-moving .menu {
      overflow: hidden;
    }
    :global(html.js) .group[data-group][data-instant],
    :global(html.js) .group[data-instant] .menu,
    :global(html.js) .group[data-instant] .group__btn :global(svg) {
      transition: none;
    }
    :global(html.js) .group__link,
    :global(html.js) .menu a {
      display: flex;
      align-items: center;
      min-height: 2.75rem;
      padding-block: 0.4rem;
    }
    :global(html.js) .nav__tools {
      display: flex;
      flex-wrap: nowrap;
      align-items: center;
      gap: 0.75rem;
      margin-top: 1.5rem;
    }
    :global(html.js) .nav__tools .btn {
      flex: 1;
    }
    /* On the rail, Contact Us is filled with the rail's text colour. */
    :global(html.js) .nav .btn--primary {
      background: var(--on-surface-btn);
      border-color: var(--on-surface-btn);
      color: var(--on-surface-btn-text);
    }
  }
  @media (max-width: 61.99rem) {
    @starting-style {
      :global(html.js) .site-header.is-open .nav {
        transform: translateX(100%);
      }
    }
  }

  /* 62rem and wider: the top bar. */
  @media (min-width: 62rem) {
    .menu-toggle {
      display: none;
    }
    /* The bar scrolls with the page, on the page colour, with no line under it. */
    .site-header__in {
      display: flex;
      align-items: center;
      gap: 2rem;
      min-height: 5rem;
      width: min(100% - 2 * var(--gutter), var(--max));
      margin-inline: auto;
    }
    .bar {
      margin-right: auto;
    }
    .brand__name {
      display: none;
    }
    .nav {
      display: flex;
      align-items: center;
      align-self: stretch;
      gap: 2rem;
    }
    .groups {
      display: flex;
      align-self: stretch;
      gap: 0.25rem;
    }
    .group {
      position: relative;
      display: flex;
      align-items: center;
    }
    .group__title {
      display: none;
    }
    .group__btn {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      min-height: 2.75rem;
      padding: 0.5rem 0.75rem;
      border: 0;
      border-radius: 4px;
      background: none;
      color: inherit;
      cursor: pointer;
      font: inherit;
      font-size: 1.0625rem;
      font-weight: 500;
      line-height: 1.2;
    }
    .group__link {
      display: inline-flex;
      align-items: center;
      min-height: 2.75rem;
      padding: 0.5rem 0.75rem;
      border-radius: 4px;
      font-weight: 500;
      line-height: 1.2;
    }
    /* The current section is in the accent colour with an underline; Home only takes the colour. */
    .group__btn[aria-current],
    .group__link[aria-current] {
      color: var(--accent);
      font-weight: 600;
    }
    .group__btn[aria-current],
    .group__link[aria-current]:not(.group__link--home) {
      text-decoration-line: underline;
      text-decoration-thickness: 3px;
      text-underline-offset: 0.35em;
    }
    .group__btn :global(svg) {
      transition: transform 120ms var(--ease-out);
    }
    /* An open menu's button takes the charcoal of its panel. */
    .group.is-open .group__btn {
      background: var(--surface);
      color: var(--surface-text);
    }
    .group.is-open .group__btn :global(svg) {
      transform: rotate(180deg);
      transition-duration: 180ms;
    }
    /* A menu is a panel 6px under its button that covers the page. It grows in over 180ms and fades out
       over 120ms. Moving from one open menu to the next shows the next one at once, and Escape closes
       at once. */
    .menu {
      position: absolute;
      top: calc(50% + 1.75rem);
      left: 0;
      z-index: 20;
      display: block;
      min-width: 15rem;
      padding: 0.375rem;
      border-radius: 4px;
      background: var(--surface);
      color: var(--surface-text);
      box-shadow: var(--menu-shadow);
      white-space: nowrap;
      transform-origin: top left;
      visibility: hidden;
      opacity: 0;
      transform: translateY(-4px) scale(0.98);
      transition:
        opacity 120ms var(--ease-out),
        transform 120ms var(--ease-out),
        visibility 0s linear 120ms;
    }
    .group.is-open .menu {
      visibility: visible;
      opacity: 1;
      transform: none;
      transition:
        opacity 180ms var(--ease-out),
        transform 180ms var(--ease-out);
    }
    .group[data-instant] .menu,
    .group[data-instant] .group__btn :global(svg) {
      transition: none;
    }
    .menu a {
      display: flex;
      align-items: center;
      min-height: 2.75rem;
      padding: 0.4rem 0.75rem;
      border-radius: 3px;
    }
    .menu a:focus-visible {
      outline-color: var(--surface-text);
      outline-offset: -3px;
    }
    /* Without JavaScript a menu opens on hover or keyboard focus. */
    :global(html:not(.js)) .group:is(:hover, :focus-within) .menu {
      visibility: visible;
      opacity: 1;
      transform: none;
      transition:
        opacity 180ms var(--ease-out),
        transform 180ms var(--ease-out),
        visibility 0s;
    }
  }
  @media (min-width: 80rem) {
    .brand__name {
      display: inline;
    }
  }

  /* Hover, only where there is a mouse. It swaps the two colours of the ground an item sits on, so the
     highlight is equally strong in both themes. Current items keep their underline. */
  @media (hover: hover) and (pointer: fine) {
    .theme-toggle:hover,
    .nav .menu a:hover,
    .nav .group__link:hover,
    .nav .group .group__btn:hover {
      background: var(--hover-bg);
      border-color: var(--hover-bg);
      color: var(--hover-text);
      text-decoration-line: none;
    }
    .nav .group__link[aria-current]:not(.group__link--home):hover,
    .nav .menu a[aria-current]:hover {
      text-decoration-line: underline;
    }
  }
  @media (hover: hover) and (pointer: fine) and (min-width: 62rem) {
    /* Only the top bar marks the current group's button; in the rail it has no current-page styling. */
    .nav .group .group__btn[aria-current]:hover {
      text-decoration-line: underline;
    }
    .nav .menu a:hover {
      background: var(--panel-hover-bg);
      color: var(--panel-hover-text);
    }
  }
  @media (hover: hover) and (pointer: fine) and (max-width: 61.99rem) {
    /* The rail's Contact Us turns into an outline of the same colours under the pointer. */
    :global(html.js) .nav .btn--primary:hover {
      background: var(--surface);
      border-color: var(--surface-text);
      color: var(--surface-text);
    }
  }

  /* Reduced motion: movement goes, the short fades stay. */
  @media (prefers-reduced-motion: reduce) {
    .group__btn,
    .group__link,
    .theme-toggle,
    .menu a,
    .group .group__btn :global(svg),
    .group.is-open .group__btn :global(svg) {
      transition: none;
    }
    .theme-toggle:active,
    .group__btn:active {
      transform: none;
    }
    :global(html.js) .nav,
    :global(html.js) .site-header.is-open .nav,
    :global(html.js) .group[data-group],
    :global(html.js) .group__btn :global(svg),
    :global(html.js) .group.is-open .group__btn :global(svg) {
      transition: none;
    }
  }
  @media (min-width: 62rem) and (prefers-reduced-motion: reduce) {
    .menu,
    .group.is-open .menu {
      transform: none;
    }
  }
  @media (max-width: 61.99rem) and (prefers-reduced-motion: reduce) {
    :global(html.js) .site-header {
      transition:
        opacity 150ms ease,
        visibility 0s;
    }
    :global(html.js) .site-header.is-hidden {
      transform: none;
      opacity: 0;
      visibility: hidden;
      transition:
        opacity 150ms ease,
        visibility 0s linear 150ms;
    }
  }
</style>
