import { useEffect, useMemo, useRef, useState } from 'react'
import { Icon, Brand } from './Brand'
import './App.css'

type Seller = { name: string; earnings: string; notableSale: string }
type Shoutout = { id: string; name: string; note: string }
type FormState = {
  budget: string
  earnings: string
  sellers: Seller[]
  shoutouts: Shoutout[]
  asoComment: string
  npsScore: string
  rushLevel: number
  glazeLevel: number
  resultLevel: number
  draft: string
}

const storageKey = 'dagens-tall-form'
const newId = () => crypto.randomUUID()
const apiBaseUrl = (import.meta.env.VITE_API_URL ?? '').replace(/\/$/, '')
const googleClientId = import.meta.env.VITE_GOOGLE_CLIENT_ID

const defaultState: FormState = {
  budget: '',
  earnings: '',
  sellers: Array.from({ length: 3 }, () => ({
    name: '',
    earnings: '',
    notableSale: '',
  })),
  shoutouts: [],
  asoComment: '',
  npsScore: '',
  rushLevel: 3,
  glazeLevel: 3,
  resultLevel: 3,
  draft: '',
}

const resultLabels = [
  'Langt under budsjett',
  'Rett under budsjett',
  'På budsjett',
  'Over budsjett',
  'Knust budsjettet',
]

const glazeLabels = [
  'Nøktern',
  'Litt ekstra',
  'Varm',
  'Entusiastisk',
  'Full jubel',
]

const rushLabels = [
  'Svært lite folk',
  'Lite kundetrykk',
  'Vanlig kundetrykk',
  'Høyt kundetrykk',
  'Stort kundetrykk',
]

function readStoredState(): FormState {
  try {
    const stored = sessionStorage.getItem(storageKey)
    if (!stored) return defaultState

    const parsed = JSON.parse(stored) as Partial<FormState>
    return {
      ...defaultState,
      ...parsed,
      sellers: parsed.sellers?.length === 3 ? parsed.sellers : defaultState.sellers,
      shoutouts: parsed.shoutouts ?? [],
    }
  } catch {
    return defaultState
  }
}

const toNumber = (value: string) => {
  const norwegianNumber = value.trim().replace(/[\s.]/g, '').replace(',', '.')
  return norwegianNumber ? Number(norwegianNumber) : Number.NaN
}

const money = new Intl.NumberFormat('nb-NO', {
  style: 'currency',
  currency: 'NOK',
  maximumFractionDigits: 0,
})

function App() {
  const [form, setForm] = useState<FormState>(readStoredState)
  const [showToneDialog, setShowToneDialog] = useState(false)
  const [showDraftDialog, setShowDraftDialog] = useState(false)
  const [darkMode, setDarkMode] = useState(() => sessionStorage.getItem('dagens-tall-theme') !== 'light')
  const [showSales, setShowSales] = useState(() => form.sellers.some((seller) => seller.notableSale.trim()))
  const [idToken, setIdToken] = useState('')
  const [googleReady, setGoogleReady] = useState(false)
  const [canUseDevMode, setCanUseDevMode] = useState(false)
  const [devDataLoaded, setDevDataLoaded] = useState(() => sessionStorage.getItem('dagens-tall-dev-data') === 'true')
  const [authError, setAuthError] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [invalidField, setInvalidField] = useState('')
  const [copyStatus, setCopyStatus] = useState('')
  const reportRef = useRef<HTMLFormElement>(null)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const googleButtonRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (idToken) return
    if (!googleClientId) {
      setAuthError('Google-innlogging er ikke konfigurert. Legg inn VITE_GOOGLE_CLIENT_ID.')
      return
    }

    const existingScript = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]',
    )
    const script = existingScript ?? document.createElement('script')
    const initializeGoogleLogin = () => {
      if (!window.google) return
      window.google.accounts.id.initialize({
        client_id: googleClientId,
        callback: (response) => {
          setIdToken(response.credential)
          setAuthError('')
        },
      })
      setGoogleReady(true)
    }

    script.addEventListener('load', initializeGoogleLogin)
    script.addEventListener('error', () => setAuthError('Kunne ikke laste Google-innlogging. Sjekk internettforbindelsen.'))
    if (!existingScript) {
      script.src = 'https://accounts.google.com/gsi/client'
      script.async = true
      script.defer = true
      document.head.appendChild(script)
    } else if (window.google) {
      initializeGoogleLogin()
    }
    return () => script.removeEventListener('load', initializeGoogleLogin)
  }, [idToken])

  useEffect(() => {
    const buttonContainer = googleButtonRef.current
    if (idToken || !googleReady || !window.google || !buttonContainer) return

    buttonContainer.replaceChildren()
    window.google.accounts.id.renderButton(buttonContainer, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      text: 'continue_with',
      shape: 'rectangular',
      logo_alignment: 'left',
      locale: 'no',
      width: Math.min(296, buttonContainer.clientWidth),
    })
  }, [googleReady, idToken])

  useEffect(() => {
    sessionStorage.setItem(storageKey, JSON.stringify(form))
  }, [form])

  useEffect(() => {
    sessionStorage.setItem('dagens-tall-dev-data', String(devDataLoaded))
  }, [devDataLoaded])

  useEffect(() => {
    if (!idToken) {
      setCanUseDevMode(false)
      return
    }

    const loadSession = async () => {
      try {
        const response = await fetch(`${apiBaseUrl}/api/session`, {
          headers: { Authorization: `Bearer ${idToken}` },
        })
        const data: unknown = await response.json()

        if (response.ok && data && typeof data === 'object' && 'canUseDevMode' in data && typeof data.canUseDevMode === 'boolean') {
          setCanUseDevMode(data.canUseDevMode)
        }
      } catch {
        setCanUseDevMode(false)
      }
    }

    void loadSession()
  }, [idToken])

  useEffect(() => {
    sessionStorage.setItem('dagens-tall-theme', darkMode ? 'dark' : 'light')
    document.documentElement.dataset.theme = darkMode ? 'dark' : 'light'
  }, [darkMode])

  useEffect(() => {
    const dialog = dialogRef.current
    if (showToneDialog || showDraftDialog) dialog?.showModal()
    else dialog?.close()
  }, [showToneDialog, showDraftDialog])

  const budget = toNumber(form.budget)
  const earnings = toNumber(form.earnings)
  const hasNumbers = Number.isFinite(budget) && budget >= 0 && Number.isFinite(earnings) && earnings >= 0
  const difference = hasNumbers ? earnings - budget : 0
  const percentage = hasNumbers && budget !== 0 ? (difference / budget) * 100 : 0
  const tokens = useMemo(() => {
    const values: Record<string, string> = {}
    if (hasNumbers) {
      values.B = money.format(budget)
      values.I = money.format(earnings)
      const direction = difference === 0 ? 'på budsjett' : difference > 0 ? 'over budsjett' : 'under budsjett'
      values.AVVIK = budget === 0
        ? `${money.format(difference)} ${direction}`
        : `${money.format(Math.abs(difference))} (${Math.abs(percentage).toLocaleString('nb-NO', { maximumFractionDigits: 1 })} % ${direction})`
    }
    form.sellers.forEach((seller, index) => {
      const number = index + 1
      if (seller.name.trim()) values[`S${number}`] = seller.name.trim()
      const sellerEarnings = toNumber(seller.earnings)
      if (seller.earnings !== '' && Number.isFinite(sellerEarnings)) values[`SI${number}`] = money.format(sellerEarnings)
      if (seller.notableSale.trim()) values[`MS${number}`] = seller.notableSale.trim()
    })
    form.shoutouts.forEach((shoutout, index) => {
      const number = index + 1
      if (shoutout.name.trim()) values[`SHOUTOUT${number}_NAVN`] = shoutout.name.trim()
      if (shoutout.note.trim()) values[`SHOUTOUT${number}_TEKST`] = shoutout.note.trim()
    })
    if (form.asoComment.trim()) values.ASO = form.asoComment.trim()
    if (form.npsScore.trim()) values.NPS = form.npsScore.trim()
    return values
  }, [budget, difference, earnings, form, hasNumbers, percentage])

  const unresolvedTokens = useMemo(() => [...new Set(form.draft.match(/\[[A-Z0-9_]+\]/g) ?? [])], [form.draft])

  const update = (patch: Partial<FormState>) => setForm((current) => ({ ...current, ...patch }))
  const updateSeller = (index: number, patch: Partial<Seller>) => update({ sellers: form.sellers.map((seller, sellerIndex) => sellerIndex === index ? { ...seller, ...patch } : seller) })
  const updateShoutout = (id: string, patch: Partial<Shoutout>) => update({ shoutouts: form.shoutouts.map((shoutout) => shoutout.id === id ? { ...shoutout, ...patch } : shoutout) })
  const replaceTokens = (template: string) => template.replace(/\[([A-Z0-9_]+)\]/g, (fullToken, key: string) => tokens[key] ?? fullToken)
  const npsNumber = Number(form.npsScore)
  const invalidNps = !Number.isInteger(npsNumber) || npsNumber < 0 || npsNumber > 100
  const fieldProps = (name: string) => ({
    name,
    'aria-invalid': Boolean(error && invalidField === name),
    'aria-describedby': error && invalidField === name ? 'form-error' : undefined,
  })

  function openToneDialog() {
    const invalid = (field: string, message: string) => {
      const input = reportRef.current?.querySelector<HTMLInputElement>('[name="' + field + '"]')
      const details = input?.closest('details')
      if (details) details.open = true
      setInvalidField(field)
      input?.focus()
      setError(message)
    }
    if (!Number.isFinite(budget) || budget < 0) return invalid('budget', 'Skriv inn et gyldig budsjett.')
    if (!Number.isFinite(earnings) || earnings < 0) return invalid('earnings', 'Skriv inn gyldig inntjening.')
    for (const [i, seller] of form.sellers.entries()) {
      if (!seller.name.trim()) return invalid('seller' + i, 'Fyll inn navn på selger nummer ' + (i + 1) + '.')
      if (!Number.isFinite(toNumber(seller.earnings))) return invalid('amount' + i, 'Fyll inn inntjening for selger nummer ' + (i + 1) + '.')
    }
    for (const item of form.shoutouts) {
      if (Boolean(item.name.trim()) !== Boolean(item.note.trim())) {
        return invalid((item.name.trim() ? 'note' : 'name') + item.id, 'Fyll inn både navn og begrunnelse for ekstra innsats.')
      }
    }
    if (form.npsScore.trim() && invalidNps) {
      return invalid('nps', 'NPS må være et heltall fra 0 til 100.')
    }
    setError('')
    setInvalidField('')
    setShowToneDialog(true)
  }

  function closeDialog() {
    if (loading) return
    setShowToneDialog(false)
    setShowDraftDialog(false)
    setError('')
    setCopyStatus('')
  }

  async function generateDraft() {
    setError('')
    setCopyStatus('')
    setLoading(true)
    try {
      const response = await fetch(`${apiBaseUrl}/api/generate-daily-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
        body: JSON.stringify({
          resultLevel: form.resultLevel,
          rushLevel: form.rushLevel,
          glazeLevel: form.glazeLevel,
          shoutouts: form.shoutouts.flatMap((shoutout, index) => shoutout.name.trim() && shoutout.note.trim() ? [{ slot: index + 1, note: shoutout.note.trim() }] : []),
          notableSales: form.sellers.flatMap((seller, index) => seller.name.trim() && seller.notableSale.trim() ? [{ slot: index + 1, note: seller.notableSale.trim() }] : []),
          asoComment: form.asoComment.trim() || null,
          npsScore: form.npsScore.trim() ? Number(form.npsScore) : null,
        }),
      })
      if (!response.ok) {
        const errorData: unknown = await response.json().catch(() => null)
        const message = errorData && typeof errorData === 'object' && 'detail' in errorData && typeof errorData.detail === 'string' ? errorData.detail : 'Kunne ikke lage utkastet akkurat nå.'
        throw new Error(message)
      }
      const data: unknown = await response.json()
      if (!data || typeof data !== 'object' || !('template' in data) || typeof data.template !== 'string') throw new Error('Backend returnerte ikke en gyldig mal.')
      update({ draft: replaceTokens(data.template) })
      setShowDraftDialog(true)
      setShowToneDialog(false)
    } catch (caught) {
      if (caught instanceof Error && /logg inn|Google-innlogging/i.test(caught.message)) {
        setShowToneDialog(false)
        setAuthError(caught.message)
        setIdToken('')
      }
      setError(caught instanceof Error ? caught.message : 'Noe gikk galt ved generering.')
    } finally {
      setLoading(false)
    }
  }

  async function copyDraft() {
    if (!form.draft) return
    try {
      await navigator.clipboard.writeText(form.draft)
      setCopyStatus('Kopiert – klart til å limes inn i Teams.')
    } catch {
      setError('Kunne ikke kopiere automatisk. Marker teksten og kopier manuelt.')
    }
  }

  function signOut() {
    window.google?.accounts.id.disableAutoSelect()
    setIdToken('')
    setError('')
    setCopyStatus('')
  }

  function loadDevData() {
    setShowSales(true)
    setForm({
      ...defaultState,
      budget: '50000',
      earnings: '60000',
      sellers: [
        { name: 'Foo', earnings: '12000', notableSale: 'TV' },
        { name: 'Bar', earnings: '10000', notableSale: 'oppvaskmaskin' },
        { name: 'Baz', earnings: '3500', notableSale: '' },
      ],
      shoutouts: [
        { id: newId(), name: 'Foo', note: 'tok panten' },
      ],
      asoComment: 'Bra jobbet',
      npsScore: '85',
    })
    setDevDataLoaded(true)
    setError('')
    setCopyStatus('')
  }

  function clearDevData() {
    setShowSales(false)
    setForm(defaultState)
    setDevDataLoaded(false)
    setError('')
    setCopyStatus('')
  }

  const themeLabel = darkMode ? 'Bruk lys modus' : 'Bruk mørk modus'
  const themeButton = (
    <button type="button" className="icon-button theme" title={themeLabel} aria-label={themeLabel}
      onClick={() => setDarkMode(!darkMode)}>
      <Icon name={darkMode ? 'sun' : 'moon'} />
    </button>
  )

  if (!idToken) {
    return (
      <main className="login">
        {themeButton}
        <section aria-labelledby="login-title">
          <h1 id="login-title"><Brand /></h1>
          <div className="google-login" ref={googleButtonRef}>
            {!googleReady && !authError && 'Laster Google-innlogging …'}
          </div>
          {authError && <p role="alert" className="error">{authError}</p>}
        </section>
      </main>
    )
  }

  const today = new Date().toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const settings = [
    { key: 'resultLevel', title: 'Resultat', labels: resultLabels },
    { key: 'rushLevel', title: 'Kundetrykk', labels: rushLabels },
    { key: 'glazeLevel', title: 'Entusiasme', labels: glazeLabels },
  ] as const

  return (
    <>
      <header className="toolbar">
        <div className="wrap">
          <div className="brand"><Brand /></div>
          {canUseDevMode && (
            <button type="button" className="dev" onClick={devDataLoaded ? clearDevData : loadDevData}>
              {devDataLoaded ? 'Fjern testdata' : 'Fyll inn testdata'}
            </button>
          )}
          {themeButton}
          <button type="button" onClick={signOut} className="logout" aria-label="Logg ut">
            <Icon name="logout" /><span>Logg ut</span>
          </button>
        </div>
      </header>

      <main className="wrap report">
        <div className="report-title">
          <h1>Dagsrapport</h1>
          <span>{today.charAt(0).toUpperCase() + today.slice(1)}</span>
        </div>
        <form ref={reportRef} noValidate onSubmit={(event) => { event.preventDefault(); openToneDialog() }}
          onInput={() => setError('')}>
          <section className="results" aria-label="Dagens resultat">
            <label>Budsjett
              <span className="currency">
                <input {...fieldProps('budget')} required inputMode="decimal" value={form.budget} placeholder="0"
                  onChange={(event) => update({ budget: event.target.value })} />
              </span>
            </label>
            <label>Inntjening
              <span className="currency">
                <input {...fieldProps('earnings')} required inputMode="decimal" value={form.earnings} placeholder="0"
                  onChange={(event) => update({ earnings: event.target.value })} />
              </span>
            </label>
            <div className="deviation">
              Avvik fra budsjett
              <output className={!hasNumbers ? '' : difference < 0 ? 'negative' : 'positive'}>
                {!hasNumbers ? '—' : difference === 0 ? 'På budsjett' : <>
                  {difference > 0 && '+'}{money.format(difference)}
                  {budget > 0 && <small>({percentage.toLocaleString('nb-NO', { maximumFractionDigits: 1, signDisplay: 'exceptZero' })} %)</small>}
                </>}
              </output>
            </div>
          </section>

          <section className="sellers" aria-labelledby="seller-heading">
            <div className="seller-title">
              <h2 id="seller-heading">Topp 3 selgere</h2>
              <button className="toggle-sales" type="button" aria-expanded={showSales}
                onClick={() => setShowSales(!showSales)}>
                {showSales ? 'Skjul høydepunkter' : 'Vis høydepunkter'}
              </button>
            </div>
            <div className="seller headings" aria-hidden="true">
              <span /><span>Navn</span><span>Inntjening</span><span>Salgshøydepunkt <em>(valgfritt)</em></span>
            </div>
            {form.sellers.map((seller, i) => (
              <div className="seller" key={i}>
                <span className="rank" aria-hidden="true">0{i + 1}</span>
                <input aria-label={'Navn på selger ' + (i + 1)} {...fieldProps('seller' + i)} required
                  value={seller.name} onChange={(event) => updateSeller(i, { name: event.target.value })} />
                <span className="currency">
                  <input aria-label={'Inntjening for selger ' + (i + 1)} {...fieldProps('amount' + i)} required inputMode="decimal"
                    placeholder="0" value={seller.earnings} onChange={(event) => updateSeller(i, { earnings: event.target.value })} />
                </span>
                <textarea className={showSales ? 'sale visible' : 'sale'} rows={1}
                  aria-label={'Salgshøydepunkt for selger ' + (i + 1) + ' (valgfritt)'}
                  placeholder="Salgshøydepunkt" value={seller.notableSale}
                  onChange={(event) => updateSeller(i, { notableSale: event.target.value })} />
              </div>
            ))}
          </section>

          <details>
            <summary>
              Ekstra innsats
              {form.shoutouts.length > 0 && <small>{form.shoutouts.length} lagt til</small>}
              <Icon name="down" />
            </summary>
            <div className="extras">
              {form.shoutouts.map((item, i) => (
                <div className="shout" key={item.id}>
                  <label>Navn
                    <input {...fieldProps('name' + item.id)} value={item.name}
                      onChange={(event) => updateShoutout(item.id, { name: event.target.value })} />
                  </label>
                  <label>Hva gjorde personen?
                    <input {...fieldProps('note' + item.id)} placeholder="Kort begrunnelse" value={item.note}
                      onChange={(event) => updateShoutout(item.id, { note: event.target.value })} />
                  </label>
                  <button type="button" className="icon-button" aria-label={'Fjern omtale ' + (i + 1)}
                    onClick={() => { setError(''); update({ shoutouts: form.shoutouts.filter((other) => other.id !== item.id) }) }}>
                    <Icon name="close" />
                  </button>
                </div>
              ))}
              <button type="button" className="add" onClick={() => {
                const id = newId()
                update({ shoutouts: [...form.shoutouts, { id, name: '', note: '' }] })
                requestAnimationFrame(() => reportRef.current?.querySelector<HTMLInputElement>('[name="name' + id + '"]')?.focus())
              }}><Icon name="plus" />Legg til person</button>
            </div>
          </details>
          <details>
            <summary>
              ASO og NPS
              {(form.npsScore || form.asoComment) && <small>{form.npsScore ? 'NPS ' + form.npsScore : 'Kommentar lagt til'}</small>}
              <Icon name="down" />
            </summary>
            <div className="extras service">
              <label>ASO-kommentar
                <textarea rows={3} placeholder="Hvordan gikk det i kassen og på support?"
                  value={form.asoComment} onChange={(event) => update({ asoComment: event.target.value })} />
              </label>
              <label>NPS-score
                <input {...fieldProps('nps')} inputMode="numeric" placeholder="0–100" value={form.npsScore}
                  onChange={(event) => update({ npsScore: event.target.value })} />
                {form.npsScore && <small>
                  {invalidNps ? 'Bruk et heltall fra 0 til 100'
                    : npsNumber >= 80 ? 'Bra kundeopplevelse' : npsNumber >= 50 ? 'Middels kundeopplevelse' : 'Lav kundeopplevelse'}
                </small>}
              </label>
            </div>
          </details>
          {error && !showToneDialog && !showDraftDialog && <p id="form-error" className="error" role="alert">{error}</p>}
          <footer>
            <small>Lagres i denne fanen</small>
            {form.draft && <button type="button" onClick={() => { setError(''); setShowDraftDialog(true) }}>Åpne utkast</button>}
            <button className="primary" type="submit">Lag Teams-utkast</button>
          </footer>
        </form>

        <dialog ref={dialogRef} aria-labelledby="dialog-title" onCancel={(event) => { event.preventDefault(); closeDialog() }}
          className={showDraftDialog ? 'draft' : ''} onClick={(event) => { if (event.target === event.currentTarget) closeDialog() }}>
          <div className="dialog-body">
            <button className="icon-button close" type="button" aria-label="Lukk" onClick={closeDialog} disabled={loading}>
              <Icon name="close" />
            </button>
            {showToneDialog && <>
              <h2 id="dialog-title">Velg tone</h2>
              <p>Navnefelt og salgstall blir i nettleseren. Fritekst og NPS sendes til KI sammen med valgene under.</p>
              {settings.map(({ key, title, labels }) => (
                <label key={key} className="slider">
                  <span>{title}<output>{labels[form[key] - 1]}</output></span>
                  <input type="range" min="1" max="5" value={form[key]} disabled={loading}
                    aria-valuetext={labels[form[key] - 1]} onChange={(event) => update({ [key]: Number(event.target.value) })} />
                </label>
              ))}
            </>}
            {showDraftDialog && <>
              <h2 id="dialog-title">Teams-utkast</h2>
              <p>Se over teksten og gjør eventuelle endringer før du kopierer.</p>
              <textarea className="draft-area" rows={12} value={form.draft} aria-label="Rediger Teams-utkast"
                onChange={(event) => { setError(''); setCopyStatus(''); update({ draft: event.target.value }) }} />
              {unresolvedTokens.length > 0 && <p className="error">Fyll inn manglende verdier for {unresolvedTokens.join(', ')}.</p>}
              {copyStatus && <p role="status" className="positive">{copyStatus}</p>}
            </>}
            {error && (showToneDialog || showDraftDialog) && <p role="alert" className="error">{error}</p>}
            <div className="actions">
              <button type="button" onClick={closeDialog} disabled={loading}>{showToneDialog ? 'Tilbake' : 'Lukk'}</button>
              {showToneDialog
                ? <button type="button" className="primary" onClick={generateDraft} disabled={loading}>{loading ? 'Lager utkast …' : 'Generer utkast'}</button>
                : <button type="button" className="primary" onClick={copyDraft} disabled={!form.draft.trim()}><Icon name="copy" />Kopier til Teams</button>}
            </div>
          </div>
        </dialog>
      </main>
    </>
  )
}

export default App
