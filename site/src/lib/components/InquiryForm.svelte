<script>
  /**
   * The inquiry form on Contact Us (DELIVERY/redesign/generator/contact-options.mjs).
   *
   * Two modes. Static hosting has no server to receive a POST, so the GitHub Pages build compiles in
   * `VITE_ENQUIRY_MODE=mailto` (.github/workflows/pages.yml): a valid form then shows the finished
   * email, and the visitor sends it from their own email app. Otherwise the form posts to
   * /api/inquiries, which `npm run serve` (server/inquiries.mjs) records in data/inquiries.jsonl with
   * a timestamp, the source page and the consent sentence. Only that mode asks for consent.
   *
   * Validation runs on submit only. Each error sits under its field, and focus moves to the first
   * field with an error.
   */
  import { tick } from 'svelte';
  import { resolve } from '$app/paths';

  const STATIC_MODE = import.meta.env.VITE_ENQUIRY_MODE === 'mailto';

  let {
    email = 'Pongsun.B@chula.ac.th',
    source = '/contact/',
    endpoint = '/api/inquiries',
    staticMode = STATIC_MODE
  } = $props();

  /* The values are the server's keys for the inquiry type (server/inquiries.mjs). */
  const TOPICS = [
    {
      value: 'data-access',
      name: 'Data access',
      hint: 'Walk-access layers and other datasets held by the group'
    },
    {
      value: 'collaboration',
      name: 'Collaboration',
      hint: 'Joint projects on travel behavior, accessibility or transport planning in Thailand and the region'
    },
    {
      value: 'study',
      name: 'Study with the group',
      hint: 'Graduate supervision in the Transportation Engineering division of the Department of Civil Engineering'
    },
    {
      value: 'media',
      name: 'Media and public questions',
      hint: 'Questions about the walk-access map, mode choice or how the group reads Bangkok travel'
    }
  ];

  const CONSENT_TEXT = 'I agree that TBRG may store this inquiry and contact me about it.';
  const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MAX = 2000;

  /** @typedef {'topic' | 'name' | 'mail' | 'affiliation' | 'use' | 'message' | 'consent'} Field */
  /** The order of the fields on the page; the first one with an error takes focus. @type {Field[]} */
  const ORDER = ['topic', 'name', 'mail', 'affiliation', 'use', 'message', 'consent'];

  let topic = $state('');
  let name = $state('');
  let mail = $state('');
  let affiliation = $state('');
  let use = $state('');
  let org = $state('');
  let message = $state('');
  let consent = $state(false);
  let trap = $state(''); // honeypot, must stay empty

  /** @type {Partial<Record<Field, string>>} */
  let errors = $state({});
  /** idle: the form; submitting: waiting for the server; review: the finished email (static mode);
      success: the server recorded it; error: the server could not be reached. */
  let status = $state(/** @type {'idle' | 'submitting' | 'review' | 'success' | 'error'} */ ('idle'));
  let reference = $state('');
  let copyStatus = $state('');
  /** @type {HTMLElement | undefined} */
  let resultEl = $state();

  const isData = $derived(topic === 'data-access');
  const topicName = $derived(TOPICS.find((t) => t.value === topic)?.name ?? '');

  /* The email the visitor sends in static mode. */
  const draft = $derived.by(() => {
    const lines = [`About: ${topicName}`, `Name: ${name.trim()}`, `Email: ${mail.trim()}`];
    if (isData) lines.push(`Affiliation: ${affiliation.trim()}`, `Intended use: ${use.trim()}`);
    else if (org.trim()) lines.push(`Organization: ${org.trim()}`);
    lines.push('', message.trim());
    const subject = `${topicName}: ${name.trim()}`;
    const body = lines.join('\n');
    const href = `mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
    return { subject, body, href };
  });

  /** Checks every field that is on screen. Fields hidden for the chosen topic are skipped. */
  function validate() {
    /** @type {Partial<Record<Field, string>>} */
    const e = {};
    if (!topic) e.topic = 'Choose what your message is about.';
    if (!name.trim()) e.name = 'Enter your name.';
    if (!mail.trim()) e.mail = 'Enter your email address.';
    else if (!EMAIL.test(mail.trim())) e.mail = 'Enter an email address in the form name@example.com.';
    if (isData) {
      if (!affiliation.trim()) e.affiliation = 'Enter your university, agency or company.';
      if (!use.trim()) e.use = 'Say what you will use the data for.';
    }
    if (!message.trim()) e.message = 'Write your message.';
    else if (message.trim().length > MAX) e.message = 'Shorten your message to 2,000 characters.';
    if (!staticMode && !consent) e.consent = 'Please confirm you agree before sending.';
    for (const key of /** @type {Field[]} */ (Object.keys(e))) e[key] = 'Error: ' + e[key];
    return e;
  }

  /** Shows a result in place of the form and moves focus to it. */
  async function showResult() {
    await tick();
    resultEl?.focus();
  }

  /** @param {SubmitEvent} event */
  async function submit(event) {
    event.preventDefault();
    errors = validate();
    const first = ORDER.find((key) => errors[key]);
    if (first) {
      status = 'idle';
      document.getElementById('inq-' + first)?.focus();
      return;
    }

    if (trap) {
      // A bot filled the hidden field. Report success without storing anything.
      reference = 'not-stored';
      status = 'success';
      await showResult();
      return;
    }

    if (staticMode) {
      // Nothing leaves this page: the next step shows the email for the visitor to send.
      copyStatus = '';
      status = 'review';
      await showResult();
      return;
    }

    status = 'submitting';
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: mail.trim(),
          organisation: (isData ? affiliation : org).trim(),
          enquiryType: topic,
          // The server has no field for the intended use, so it opens the message.
          message: isData ? `Intended use: ${use.trim()}\n\n${message.trim()}` : message.trim(),
          consent: true,
          consentText: CONSENT_TEXT,
          source
        })
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const data = await res.json().catch(() => ({}));
      reference = data.id || 'received';
      status = 'success';
      await showResult();
    } catch {
      status = 'error';
    }
  }

  /**
   * Copies text to the clipboard, through the Clipboard API on a secure page and a hidden textarea
   * elsewhere. Reports "Copy failed" when neither works.
   *
   * @param {string} value
   * @param {string} done the status shown on success
   */
  async function copy(value, done) {
    copyStatus = '';
    let ok = false;
    if (navigator.clipboard && window.isSecureContext) {
      ok = await navigator.clipboard.writeText(value).then(
        () => true,
        () => copyByTextarea(value)
      );
    } else {
      ok = copyByTextarea(value);
    }
    // Cleared first, so the same message is announced again on a second copy.
    await tick();
    copyStatus = ok ? done : 'Copy failed';
  }

  /** @param {string} value */
  function copyByTextarea(value) {
    const back = /** @type {HTMLElement | null} */ (document.activeElement);
    const area = document.createElement('textarea');
    area.value = value;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-200px';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    area.remove();
    back?.focus();
    return ok;
  }

  async function edit() {
    copyStatus = '';
    status = 'idle';
    await tick();
    document.getElementById('inq-message')?.focus();
  }

  async function reset() {
    topic = name = mail = affiliation = use = org = message = trap = '';
    consent = false;
    errors = {};
    reference = '';
    status = 'idle';
    await tick();
    document.getElementById('inq-topic')?.focus();
  }
</script>

{#if status === 'success'}
  <div class="form-result panel on-surface" data-result role="status" tabindex="-1" bind:this={resultEl}>
    <h2>Thank you, {name.trim().split(/\s+/)[0] || 'there'}</h2>
    <p>
      Your inquiry is recorded. Reference <code>{reference}</code>. We will reply to
      <strong>{mail.trim()}</strong>.
    </p>
    <button type="button" class="btn" onclick={reset}>Send another inquiry</button>
  </div>
{:else}
  <form class="form" data-enquiry novalidate onsubmit={submit} hidden={status === 'review'}>
    <fieldset class="field">
      <legend>What is your message about?</legend>
      <p class="field__error" id="inq-topic-err" hidden={!errors.topic}>{errors.topic ?? ''}</p>
      {#each TOPICS as t, i (t.value)}
        <label class="choice">
          <input
            type="radio"
            name="topic"
            value={t.value}
            id={i === 0 ? 'inq-topic' : undefined}
            bind:group={topic}
            aria-describedby="inq-topic-err"
          />
          <span>
            <span class="choice__name">{t.name}</span>
            <span class="hint">{t.hint}</span>
          </span>
        </label>
      {/each}
    </fieldset>

    <div class="field">
      <label for="inq-name">Name</label>
      <input
        id="inq-name"
        type="text"
        autocomplete="name"
        bind:value={name}
        aria-invalid={errors.name ? 'true' : undefined}
        aria-describedby="inq-name-err"
      />
      <p class="field__error" id="inq-name-err" hidden={!errors.name}>{errors.name ?? ''}</p>
    </div>

    <div class="field">
      <label for="inq-mail">Email</label>
      <p class="hint" id="inq-mail-hint">We reply to this address</p>
      <input
        id="inq-mail"
        type="email"
        autocomplete="email"
        bind:value={mail}
        aria-invalid={errors.mail ? 'true' : undefined}
        aria-describedby="inq-mail-hint inq-mail-err"
      />
      <p class="field__error" id="inq-mail-err" hidden={!errors.mail}>{errors.mail ?? ''}</p>
    </div>

    {#if isData}
      <div class="field">
        <label for="inq-affiliation">Affiliation</label>
        <p class="hint" id="inq-affiliation-hint">Your university, agency or company</p>
        <input
          id="inq-affiliation"
          type="text"
          autocomplete="organization"
          bind:value={affiliation}
          aria-invalid={errors.affiliation ? 'true' : undefined}
          aria-describedby="inq-affiliation-hint inq-affiliation-err"
        />
        <p class="field__error" id="inq-affiliation-err" hidden={!errors.affiliation}>{errors.affiliation ?? ''}</p>
      </div>

      <div class="field">
        <label for="inq-use">Intended use</label>
        <p class="hint" id="inq-use-hint">What you will use the data for</p>
        <textarea
          id="inq-use"
          rows="3"
          bind:value={use}
          aria-invalid={errors.use ? 'true' : undefined}
          aria-describedby="inq-use-hint inq-use-err"
        ></textarea>
        <p class="field__error" id="inq-use-err" hidden={!errors.use}>{errors.use ?? ''}</p>
      </div>
    {:else if topic}
      <div class="field">
        <label for="inq-org">Organization (optional)</label>
        <input id="inq-org" type="text" autocomplete="organization" bind:value={org} />
      </div>
    {/if}

    <div class="field">
      <label for="inq-message">Message</label>
      <p class="hint" id="inq-message-hint">Up to 2,000 characters</p>
      <textarea
        id="inq-message"
        rows="5"
        bind:value={message}
        aria-invalid={errors.message ? 'true' : undefined}
        aria-describedby="inq-message-hint inq-message-err"
      ></textarea>
      <p class="field__error" id="inq-message-err" hidden={!errors.message}>{errors.message ?? ''}</p>
    </div>

    {#if !staticMode}
      <div class="field field--check">
        <input
          id="inq-consent"
          type="checkbox"
          bind:checked={consent}
          aria-invalid={errors.consent ? 'true' : undefined}
          aria-describedby="inq-consent-hint inq-consent-err"
        />
        <label for="inq-consent">{CONSENT_TEXT}</label>
        <p class="field__error" id="inq-consent-err" hidden={!errors.consent}>{errors.consent ?? ''}</p>
        <p class="hint" id="inq-consent-hint">
          What the form asks for is set out in the <a href={resolve('terms/')}>Terms and Conditions</a>.
        </p>
      </div>
    {/if}

    <div class="hp" aria-hidden="true">
      <label for="inq-website">Leave this field empty</label>
      <input id="inq-website" type="text" tabindex="-1" autocomplete="off" bind:value={trap} />
    </div>

    {#if status === 'error'}
      <p class="form__alert" role="alert">
        Error: The form could not reach the group's server. Your message has not been sent. You can
        try again, or email us directly.
        <a href="mailto:{email}?subject=Inquiry%20from%20the%20TBRG%20site">Email {email} instead</a>
      </p>
    {/if}

    <div class="form__submit">
      <button type="submit" class="btn btn--primary" disabled={status === 'submitting'}>
        {staticMode ? 'Review email' : status === 'submitting' ? 'Sending…' : 'Send inquiry'}
      </button>
      <p class="hint">
        {staticMode
          ? 'This site sends and stores nothing. The next step shows your email, and you send it yourself.'
          : 'Recorded with a timestamp, the page it came from, and your consent. Never shared.'}
      </p>
    </div>
  </form>

  {#if status === 'review'}
    <div class="form-result form-result--review" data-result tabindex="-1" bind:this={resultEl}>
      <h2>Check your email, then send it</h2>
      <dl class="mail panel on-surface">
        <div>
          <dt>To</dt>
          <dd data-out="to">{email}</dd>
        </div>
        <div>
          <dt>Subject</dt>
          <dd data-out="subject">{draft.subject}</dd>
        </div>
        <div>
          <dt>Message</dt>
          <dd data-out="body">{draft.body}</dd>
        </div>
      </dl>
      <p class="actions">
        <a class="btn btn--primary" data-mailto href={draft.href}>Open in email app</a>
        <button type="button" class="btn" data-copy="body" onclick={() => copy(draft.body, 'Message copied')}>
          Copy message
        </button>
        <button type="button" class="btn" data-copy="to" onclick={() => copy(email, 'Address copied')}>
          Copy address
        </button>
        <button type="button" class="btn" data-edit onclick={edit}>Edit message</button>
      </p>
      <p class="hint">With webmail, copy the message and the address into a new email.</p>
      <p class="status" role="status" aria-live="polite">{copyStatus}</p>
    </div>
  {/if}
{/if}

<style>
  /* A topic choice: the radio, then its name and a line on what it covers. */
  .choice {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding-block: 0.4rem;
    font-weight: 400;
    cursor: pointer;
  }
  .choice input {
    flex: none;
    width: 1.5rem;
    height: 1.5rem;
    margin: 0.15rem 0 0;
    accent-color: var(--accent);
  }
  .choice__name {
    display: block;
    font-weight: 600;
  }
  .choice .hint {
    display: block;
  }

  .form-result {
    display: grid;
    gap: 1rem;
    justify-items: start;
  }
  .form-result h2 {
    font-size: 1.25rem;
    line-height: 1.3;
  }
  .form-result--review {
    gap: 1.5rem;
    justify-items: stretch;
  }
  .form-result--review .actions {
    margin-top: 0;
  }

  /* The finished email: a label column, then the text as it will be sent. */
  .mail {
    display: grid;
    gap: 1rem;
  }
  .mail > div {
    display: grid;
    grid-template-columns: 5.5rem minmax(0, 1fr);
    gap: 1rem;
  }
  .mail dt {
    font-weight: 600;
  }
  .mail dd {
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .status {
    min-height: 1.6em;
    font-weight: 600;
  }
</style>
