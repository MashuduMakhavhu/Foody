import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader } from '@zxing/browser'
import IngredientScanner from './IngredientScanner.jsx'
import { loadProfile, saveProfile } from './storage/profileStorage.js'
import './App.css'

const conditions = [
  'Type 1 diabetes',
  'Type 2 diabetes',
  'Gestational diabetes',
  'Hypertension',
  'High cholesterol',
  'Cardiovascular disease',
  'Kidney disease',
  'Coeliac disease',
  'Gout',
  'Food allergies',
  'Food intolerances',
]

const restrictions = [
  'Gluten-free',
  'Lactose-free',
  'Vegetarian',
  'Vegan',
  'Low sodium',
  'Low sugar',
  'Low carbohydrate',
]

const goals = [
  'Weight loss',
  'Weight maintenance',
  'Muscle development',
  'Balanced nutrition',
  'General healthy eating',
]

const allergens = [
  'Peanuts',
  'Almonds',
  'Brazil nuts',
  'Cashews',
  'Hazelnuts',
  'Macadamia nuts',
  'Pecans',
  'Pistachios',
  'Walnuts',
  'Milk',
  'Eggs',
  'Soy',
  'Wheat',
  'Fish',
  'Crustaceans',
  'Molluscs',
  'Sesame',
  'Mustard',
  'Celery',
  'Lupin',
  'Sulphites',
]

function Scanner({ onBarcode }) {
  const videoRef = useRef(null)
  const controlsRef = useRef(null)
  const [cameraError, setCameraError] = useState('')
  const [running, setRunning] = useState(false)

  async function startCamera() {
    setCameraError('')
    setRunning(true)

    try {
      const reader = new BrowserMultiFormatReader()
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (result) {
            controlsRef.current?.stop()
            setRunning(false)
            onBarcode(result.getText())
          }
        },
      )
      controlsRef.current = controls
    } catch {
      setRunning(false)
      setCameraError(
        'Camera access was unavailable. Check browser permissions and try again.',
      )
    }
  }

  function stopCamera() {
    controlsRef.current?.stop()
    controlsRef.current = null
    setRunning(false)
  }

  useEffect(() => {
    return () => controlsRef.current?.stop()
  }, [])

  return (
    <div className="scanner-panel">
      <div className="camera-frame">
        <video ref={videoRef} className="camera-video" muted playsInline />
        {!running && (
          <div className="camera-placeholder">
            <span className="scan-symbol">▦</span>
            <p>Camera scanner</p>
            <span>Position a product barcode inside the camera view.</span>
          </div>
        )}
      </div>

      {cameraError && <p className="error-message">{cameraError}</p>}

      {!running ? (
        <button className="primary-button full-button" onClick={startCamera}>
          Open camera
        </button>
      ) : (
        <button className="secondary-button full-button" onClick={stopCamera}>
          Stop scanning
        </button>
      )}
    </div>
  )
}

function getTimeGreeting() {
  const hour = new Date().getHours()

  if (hour >= 5 && hour < 12) return 'Good morning.'
  if (hour >= 12 && hour < 17) return 'Good afternoon.'
  if (hour >= 17 && hour < 21) return 'Good evening.'
  return 'Good night.'
}

function App() {
  const [page, setPage] = useState('home')
  const [greeting, setGreeting] = useState(getTimeGreeting)

  useEffect(() => {
    const updateGreeting = () => setGreeting(getTimeGreeting())
    const interval = setInterval(updateGreeting, 60000)

    return () => clearInterval(interval)
  }, [])
  const [conditionsSelected, setConditionsSelected] = useState(
    () => loadProfile().conditions,
  )
  const [restrictionsSelected, setRestrictionsSelected] = useState(
    () => loadProfile().restrictions,
  )
  const [goalsSelected, setGoalsSelected] = useState(
    () => loadProfile().goals,
  )
  const [allergiesSelected, setAllergiesSelected] = useState(
    () => loadProfile().allergies,
  )
  const [barcode, setBarcode] = useState('')
  const [product, setProduct] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [profileSaved, setProfileSaved] = useState(false)
  const [profileSaveError, setProfileSaveError] = useState('')
  const ingredientScannerRef = useRef(null)

  function toggleItem(item, selected, setter) {
    setter(
      selected.includes(item)
        ? selected.filter((value) => value !== item)
        : [...selected, item],
    )
    setProfileSaved(false)
  }

  async function lookupProduct(code = barcode) {
    const cleanCode = code.trim()
    if (!cleanCode) {
      setError('Enter a product barcode first.')
      return
    }

    setBarcode(cleanCode)
    setLoading(true)
    setError('')
    setProduct(null)

    try {
      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(cleanCode)}.json?fields=product_name,brands,quantity,ingredients_text,nutriments,code,allergens,labels`,
      )

      if (!response.ok) throw new Error('Product lookup failed.')

      const data = await response.json()

      if (data.status !== 1 || !data.product) {
        throw new Error('No matching product was found in the database.')
      }

      setProduct(data.product)
    } catch (err) {
      setError(err.message || 'Unable to retrieve product information.')
    } finally {
      setLoading(false)
    }
  }

  function openScanner() {
    setProduct(null)
    setBarcode('')
    setError('')
    setPage('scan')
  }

  function openIngredientScanner() {
    ingredientScannerRef.current?.openCamera()
  }

  function renderHome() {
    return (
      <>
        <section className="welcome-section">
          <div>
            <p className="eyebrow">FOODY</p>
            <h1>{greeting}</h1>
          </div>
          <button className="profile-avatar" onClick={() => setPage('profile')}>
            {conditionsSelected.length ? 'P' : 'U'}
          </button>
        </section>

        <section className="scan-feature">
          <div className="scan-feature-content">
            <span className="eyebrow light-eyebrow">PRODUCT ANALYSIS</span>
            <h2>Understand your food</h2>
            <p>
              Scan an ingredient list and nutrition panel to understand
              what is in the food you eat.
            </p>
            <button className="light-button" onClick={openIngredientScanner}>
              Scan ingredients
            </button>
            <button
              className="scan-secondary-action"
              onClick={openScanner}
            >
              Verify a product barcode
            </button>
          </div>
          <div className="scan-feature-icon">▦</div>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <h2>Your profile</h2>
            <button className="text-button" onClick={() => setPage('profile')}>
              Edit profile
            </button>
          </div>

          <div className="information-card">
            <div className="card-heading">
              <span className="small-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M20.8 8.8c0 5.2-8.8 10-8.8 10s-8.8-4.8-8.8-10A4.8 4.8 0 0 1 12 6.2a4.8 4.8 0 0 1 8.8 2.6Z" />
                </svg>
              </span>
              <div>
                <h3>Health conditions</h3>
                <p>
                  {conditionsSelected.length
                    ? `${conditionsSelected.length} selected`
                    : 'No conditions added'}
                </p>
              </div>
            </div>
            {conditionsSelected.length > 0 && (
              <div className="tag-list">
                {conditionsSelected.map((item) => (
                  <span className="tag" key={item}>{item}</span>
                ))}
              </div>
            )}
            <div className="card-divider" />
            <div className="card-heading">
              <span className="small-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 21c-5.2-3.1-8-7.1-8-11.2C4 6.7 6.2 4 9.2 4c1.4 0 2.3.8 2.8 2 .5-1.2 1.4-2 2.8-2C17.8 4 20 6.7 20 9.8c0 4.1-2.8 8.1-8 11.2Z" />
                  <path d="M12 20V8M12 14l-3-3M12 12l3-3" />
                </svg>
              </span>
              <div>
                <h3>Dietary preferences</h3>
                <p>
                  {restrictionsSelected.length
                    ? `${restrictionsSelected.length} selected`
                    : 'No restrictions added'}
                </p>
              </div>
            </div>
            <div className="card-divider" />
            <div className="card-heading">
              <span className="small-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M5 9v6M8 6v12M16 6v12M19 9v6M8 12h8" />
                </svg>
              </span>
              <div>
                <h3>Health goals</h3>
                <p>
                  {goalsSelected.length
                    ? `${goalsSelected.length} selected`
                    : 'No goals added'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="section-block">
          <div className="section-heading">
            <h2>What you can check</h2>
          </div>
          <div className="feature-list">
            <div className="feature-row">
              <span className="feature-icon">01</span>
              <div>
                <h3>Nutrition information</h3>
                <p>Sugar, sodium, fats, carbohydrates and more.</p>
              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">02</span>
              <div>
                <h3>Product authenticity</h3>
                <p>Product records, manufacturer information and alerts.</p>
              </div>
            </div>
            <div className="feature-row">
              <span className="feature-icon">03</span>
              <div>
                <h3>Ingredient information</h3>
                <p>Allergens, ingredients and dietary considerations.</p>
              </div>
            </div>
          </div>
        </section>
      </>
    )
  }

  function renderIngredient() {
    return (
      <IngredientScanner
        conditions={conditionsSelected}
        restrictions={restrictionsSelected}
        allergies={allergiesSelected}
        goals={goalsSelected}
      />
    )
  }

  function renderProfile() {
    const groups = [
      ['Medical conditions', conditions, conditionsSelected, setConditionsSelected],
      ['Dietary restrictions', restrictions, restrictionsSelected, setRestrictionsSelected],
      ['Health goals', goals, goalsSelected, setGoalsSelected],
      ['Specific food allergies', allergens, allergiesSelected, setAllergiesSelected],
    ]

    return (
      <>
        <div className="page-heading">
          <p className="eyebrow">PERSONALISATION</p>
          <h1>Your health profile</h1>
          <p className="muted">
            Select all that apply. Your selections will guide food assessments.
          </p>
        </div>

        {groups.map(([title, items, selected, setter]) => (
          <section className="section-block" key={title}>
            <div className="section-heading">
              <h2>{title}</h2>
              <span className="count-label">{selected.length} selected</span>
            </div>
            <div className="choice-list">
              {items.map((item) => (
                <button
                  key={item}
                  className={`choice-row ${selected.includes(item) ? 'selected' : ''}`}
                  onClick={() => toggleItem(item, selected, setter)}
                  aria-pressed={selected.includes(item)}
                >
                  <span>{item}</span>
                  <span className="checkmark">
                    {selected.includes(item) ? '✓' : ''}
                  </span>
                </button>
              ))}
            </div>
          </section>
        ))}

        <button
          className="primary-button full-button save-button"
          onClick={() => {
            const saved = saveProfile({
              conditions: conditionsSelected,
              restrictions: restrictionsSelected,
              goals: goalsSelected,
              allergies: allergiesSelected,
            })

            if (saved) {
              setProfileSaveError('')
              setProfileSaved(true)
              setPage('home')
            } else {
              setProfileSaveError(
                'Your profile could not be saved on this device. Check available storage and try again.',
              )
            }
          }}
        >
          Save health profile
        </button>
        {profileSaved && <p className="success-message">Profile saved on this device.</p>}
        {profileSaveError && <p className="error-message">{profileSaveError}</p>}
        <p className="disclaimer">
          This profile supports nutritional education. It does not replace
          advice from a qualified healthcare professional.
        </p>
      </>
    )
  }

  function renderScan() {
    return (
      <>
        <div className="page-heading">
          <p className="eyebrow">PRODUCT LOOKUP</p>
          <h1>Scan product</h1>
          <p className="muted">
            Read a product barcode to retrieve available product information.
          </p>
        </div>

        <Scanner onBarcode={(code) => {
          setBarcode(code)
          lookupProduct(code)
        }} />

        <section className="section-block">
          <h2 className="manual-heading">Enter barcode manually</h2>
          <div className="barcode-input-row">
            <input
              value={barcode}
              onChange={(event) => setBarcode(event.target.value)}
              placeholder="Enter barcode number"
              inputMode="numeric"
            />
            <button
              className="primary-button"
              onClick={() => lookupProduct()}
              disabled={loading}
            >
              Search
            </button>
          </div>
        </section>

        {loading && <p className="muted status-message">Looking up product...</p>}
        {error && <div className="error-message result-message">{error}</div>}

        {product && (
          <section className="product-result">
            <p className="eyebrow">PRODUCT RECORD FOUND</p>
            <h2>{product.product_name || 'Unnamed product'}</h2>
            <p className="muted">{product.brands || 'Brand not listed'}</p>
            <div className="verification-note">
              <strong>Authenticity not independently verified</strong>
              <p>
                A database match confirms that a product record exists. It
                does not establish that this physical item is genuine or came
                from an authorised supplier.
              </p>
            </div>

            <h3>Available product information</h3>
            <p><strong>Barcode:</strong> {product.code || barcode}</p>
            <p><strong>Quantity:</strong> {product.quantity || 'Not listed'}</p>
            <p><strong>Ingredients:</strong> {product.ingredients_text || 'Not available'}</p>
            <p><strong>Allergens:</strong> {product.allergens || 'Not listed'}</p>

            <h3>Nutritional information</h3>
            <div className="nutrition-grid">
              {[
                ['Energy', product.nutriments?.['energy-kcal_100g'], 'kcal'],
                ['Sugar', product.nutriments?.sugars_100g, 'g'],
                ['Sodium', product.nutriments?.sodium_100g, 'g'],
                ['Fat', product.nutriments?.fat_100g, 'g'],
                ['Carbohydrates', product.nutriments?.carbohydrates_100g, 'g'],
                ['Protein', product.nutriments?.proteins_100g, 'g'],
              ].map(([label, value, unit]) => (
                <div className="nutrition-cell" key={label}>
                  <span>{label}</span>
                  <strong>{value != null ? `${value} ${unit}` : 'Unavailable'}</strong>
                </div>
              ))}
            </div>
            <p className="disclaimer">
              Values are per 100 g where available. Database information may
              be incomplete or user-submitted. Check the physical packaging.
            </p>
          </section>
        )}
      </>
    )
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <button className="brand" onClick={() => setPage('home')}>
          <span className="brand-mark">F</span>
          <span>Foody</span>
        </button>
        <span className="topbar-label">BETA</span>
      </header>

      <main className="main-content">
        {page === 'home' && renderHome()}
        {page === 'profile' && renderProfile()}
        {page === 'scan' && renderScan()}
        <IngredientScanner
          ref={ingredientScannerRef}
          conditions={conditionsSelected}
          restrictions={restrictionsSelected}
          allergies={allergiesSelected}
          goals={goalsSelected}
          visible={page === 'ingredient'}
          onCaptured={() => setPage('ingredient')}
        />
      </main>

      <nav className="bottom-nav">
        <button className={page === 'home' ? 'active' : ''} onClick={() => setPage('home')}>
          <span>⌂</span>Home
        </button>
        <button
          className={page === 'ingredient' ? 'active' : ''}
          onClick={openIngredientScanner}
        >
          <span className="nav-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M8 21H5a2 2 0 0 1-2-2v-3" />
              <path d="M7 12h10" />
            </svg>
          </span>Scan
        </button>
        <button className={page === 'profile' ? 'active' : ''} onClick={() => setPage('profile')}>
          <span>◎</span>Profile
        </button>
      </nav>
    </div>
  )
}

export default App
