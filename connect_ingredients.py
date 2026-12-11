from pathlib import Path

path = Path("src/App.jsx")
s = path.read_text()

def replace_once(old, new, description):
    global s
    count = s.count(old)
    if count != 1:
        raise SystemExit(
            f"STOP: {description}: expected 1 match, found {count}. "
            "No changes written."
        )
    s = s.replace(old, new, 1)

replace_once(
    "import { BrowserMultiFormatReader } from '@zxing/browser'",
    "import { BrowserMultiFormatReader } from '@zxing/browser'\n"
    "import IngredientScanner from './IngredientScanner.jsx'",
    "ingredient scanner import",
)

replace_once(
    """  function openScanner() {
    setProduct(null)
    setBarcode('')
    setError('')
    setPage('scan')
  }
""",
    """  function openScanner() {
    setProduct(null)
    setBarcode('')
    setError('')
    setPage('scan')
  }

  function openIngredientScanner() {
    setPage('ingredient')
  }
""",
    "ingredient navigation function",
)

replace_once(
    """            <h2>Scan a food product</h2>
            <p>
              Check nutritional information, ingredients and available
              product records.
            </p>
            <button className="light-button" onClick={openScanner}>
              <span>▦</span> Scan product
            </button>""",
    """            <h2>Understand your food</h2>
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
            </button>""",
    "home screen",
)

replace_once(
    "  function renderProfile() {",
    """  function renderIngredient() {
    return (
      <IngredientScanner
        conditions={conditionsSelected}
        restrictions={restrictionsSelected}
      />
    )
  }

  function renderProfile() {""",
    "ingredient page renderer",
)

replace_once(
    """        {page === 'home' && renderHome()}
        {page === 'profile' && renderProfile()}
        {page === 'scan' && renderScan()}""",
    """        {page === 'home' && renderHome()}
        {page === 'profile' && renderProfile()}
        {page === 'scan' && renderScan()}
        {page === 'ingredient' && renderIngredient()}""",
    "page rendering",
)

replace_once(
    """        <button className={page === 'scan' ? 'active' : ''} onClick={openScanner}>
          <span>▦</span>Scan
        </button>""",
    """        <button
          className={page === 'ingredient' ? 'active' : ''}
          onClick={openIngredientScanner}
        >
          <span>▦</span>Analyse
        </button>""",
    "bottom navigation",
)

path.write_text(s)
print("Ingredient scanner connected successfully.")
