import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react'

import { assessIngredients } from './engines/ingredient/ingredientEngine.js'
import { assessAllergens } from './engines/allergen/allergenEngine.js'
import { parseNutritionLabel } from './engines/nutrition/nutritionEngine.js'
import { assessNutrition } from './engines/nutrition/nutritionAssessment.js'
import { assessPersonalisedNutrition } from './engines/nutrition/personalisedNutrition.js'
import { prepareAIEvidence } from './engines/ai/aiEvidence.js'

const IngredientScanner = forwardRef(function IngredientScanner(
  { conditions = [], restrictions = [], allergies = [], goals = [], onCaptured, visible = true },
  ref,
) {
  const [file, setFile] = useState(null)
  const [preview, setPreview] = useState('')
  const [text, setText] = useState('')
  const [confidence, setConfidence] = useState(null)
  const [status, setStatus] = useState('')
  const [progress, setProgress] = useState(0)
  const [error, setError] = useState('')
  const [analysed, setAnalysed] = useState(false)
  const [busy, setBusy] = useState(false)
  const [cameraOpen, setCameraOpen] = useState(false)
  const [cameraError, setCameraError] = useState('')

  const inputRef = useRef(null)
  const videoRef = useRef(null)
  const streamRef = useRef(null)

  useImperativeHandle(ref, () => ({
    openCamera() {
      setCameraError('')
      setCameraOpen(true)
      onCaptured?.()
    },
  }), [onCaptured])

  useEffect(() => {
    if (!file) {
      setPreview('')
      return
    }

    const url = URL.createObjectURL(file)
    setPreview(url)

    return () => URL.revokeObjectURL(url)
  }, [file])

  useEffect(() => {
    if (!cameraOpen || !visible) return

    let cancelled = false
    let activeStream = null

    async function startCamera() {
      try {
        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('Live camera access is unavailable in this browser.')
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: {
            facingMode: { ideal: 'environment' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
        })

        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }

        activeStream = stream
        streamRef.current = stream

        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }
      } catch (err) {
        console.error('Camera error:', err)
        if (!cancelled) {
          setCameraError(
            err.name === 'NotAllowedError'
              ? 'Camera permission was denied. Allow camera access in your browser settings.'
              : err.message || 'Could not start the camera. Try again.'
          )
          setCameraOpen(false)
        }
      }
    }

    startCamera()

    return () => {
      cancelled = true

      if (activeStream) {
        activeStream.getTracks().forEach((track) => track.stop())
      }

      if (streamRef.current === activeStream) {
        streamRef.current = null
      }

      if (videoRef.current) {
        videoRef.current.srcObject = null
      }
    }
  }, [cameraOpen, visible])

  function chooseImage(event) {
    const selected = event.target.files?.[0]
    event.target.value = ''

    if (!selected) return

    if (!selected.type.startsWith('image/')) {
      setError('Please select a valid image.')
      return
    }

    setCameraOpen(false)
    setFile(selected)
    setText('')
    setConfidence(null)
    setProgress(0)
    setStatus('')
    setError('')
    setAnalysed(false)
    onCaptured?.()
  }

  function captureFrame() {
    const video = videoRef.current

    if (!video || !video.videoWidth || !video.videoHeight) {
      setCameraError('The camera is not ready. Please wait and try again.')
      return
    }

    const maxWidth = 1280
    const scale = Math.min(1, maxWidth / video.videoWidth)
    const canvas = document.createElement('canvas')

    canvas.width = Math.round(video.videoWidth * scale)
    canvas.height = Math.round(video.videoHeight * scale)

    const context = canvas.getContext('2d')

    if (!context) {
      setCameraError('Could not capture the camera image.')
      return
    }

    context.drawImage(video, 0, 0, canvas.width, canvas.height)

    canvas.toBlob((blob) => {
      if (!blob) {
        setCameraError('Could not create the captured image.')
        return
      }

      const capturedFile = new File([blob], 'foody-label.jpg', {
        type: 'image/jpeg',
        lastModified: Date.now(),
      })

      setFile(capturedFile)
      setText('')
      setConfidence(null)
      setProgress(0)
      setStatus('')
      setError('')
      setAnalysed(false)
      setCameraOpen(false)
    }, 'image/jpeg', 0.82)
  }

  async function extractText() {
    if (!file || busy) return

    setBusy(true)
    setError('')
    setStatus('Loading text recognition...')
    setProgress(0)
    setAnalysed(false)

    let worker

    try {
      const { createWorker } = await import('tesseract.js')

      worker = await createWorker('eng', 1, {
        logger: (message) => {
          if (message.status) setStatus(message.status)

          if (message.progress != null) {
            setProgress(Math.round(message.progress * 100))
          }
        },
      })

      const result = await worker.recognize(file)

      setText(result.data.text.trim())
      setConfidence(result.data.confidence)
      setStatus('Text extraction complete.')
    } catch (err) {
      console.error(err)
      setError(
        'Could not read this image. Check your internet connection and try a clearer photograph.',
      )
      setStatus('')
    } finally {
      if (worker) {
        try {
          await worker.terminate()
        } catch (terminationError) {
          console.error('OCR worker cleanup failed:', terminationError)
        }
      }

      setBusy(false)
    }
  }

  function analyse() {
    if (!text.trim()) return
    setAnalysed(true)
  }

  const assessment = assessIngredients(
    analysed ? text : '',
    restrictions,
    conditions,
  )

  const allergenAssessment = assessAllergens(
    analysed ? text : '',
    allergies,
  )
  const nutritionAssessment = parseNutritionLabel(
    analysed ? text : '',
  )
  const personalisedNutrition = assessPersonalisedNutrition(
    nutritionAssessment,
    { conditions, restrictions, goals },
  )
  const aiEvidence = analysed
    ? prepareAIEvidence({
        sourceText: text,
        ingredientAssessment: assessment,
        allergenAssessment,
        nutritionAssessment: assessNutrition(nutritionAssessment),
        personalisedNutrition,
        profile: { conditions, restrictions, goals, allergies },
      })
    : null
  const { findings, hasDiabetes, hasKidneyDisease } = assessment

  return (
    <div
      className="ingredient-scanner"
      data-ai-evidence-ready={aiEvidence ? 'true' : 'false'}
      style={{ display: visible ? 'block' : 'none' }}
    >
      <section className="scanner-panel">
        <div className="page-heading">
          <p className="eyebrow">FOOD ANALYSIS</p>
          <h1>Scan ingredients</h1>
          <p className="muted">
            Photograph the ingredients list or nutrition panel.
            Keep the label flat, in focus and well lit.
          </p>
        </div>

        <button
          type="button"
          className="primary-button full-button upload-button"
          onClick={() => {
            setCameraError('')
            setCameraOpen(true)
          }}
        >
          {file ? 'Scan another label' : 'Open live camera'}
        </button>

        {cameraOpen && (
          <div className="live-camera-panel">
            <div className="camera-frame">
              <video
                ref={videoRef}
                className="camera-video"
                autoPlay
                playsInline
                muted
              />
              <div className="camera-guide" />
            </div>

            <p className="capture-hint">
              Position the ingredients list or nutrition panel inside the frame.
            </p>

            <button
              type="button"
              className="primary-button full-button"
              onClick={captureFrame}
            >
              Capture label
            </button>

            <button
              type="button"
              className="secondary-button full-button"
              onClick={() => setCameraOpen(false)}
            >
              Close camera
            </button>
          </div>
        )}

        {cameraError && <p className="error-message">{cameraError}</p>}

        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          onChange={chooseImage}
          hidden
        />

        <button
          type="button"
          className="secondary-button full-button"
          onClick={() => inputRef.current?.click()}
        >
          Choose an existing image
        </button>

        <p className="capture-hint">
          Foody uses your camera inside the app. You can also choose an existing label photograph.
        </p>

        {preview && (
          <div className="ingredient-image-preview">
            <img src={preview} alt="Photographed food label" />
            <p>
              Original image: {(file.size / 1024 / 1024).toFixed(2)} MB
            </p>
          </div>
        )}

        {file && (
          <button
            type="button"
            className="secondary-button full-button"
            onClick={extractText}
            disabled={busy}
          >
            {busy ? 'Reading label...' : 'Extract text from image'}
          </button>
        )}

        {busy && (
          <div className="ocr-progress">
            <div className="ocr-progress-track">
              <div style={{ width: `${progress}%` }} />
            </div>
            <p>{status} {progress}%</p>
          </div>
        )}

        {error && <p className="error-message">{error}</p>}
      </section>

      {text && (
        <section className="section-block">
          <div className="section-heading">
            <h2>Review extracted information</h2>
          </div>

          <p className="muted">
            Correct recognition mistakes before continuing.
          </p>

          <textarea
            className="ingredient-textarea"
            value={text}
            onChange={(event) => {
              setText(event.target.value)
              setAnalysed(false)
            }}
            rows={9}
          />

          {confidence != null && (
            <p className="capture-hint">
              OCR recognition confidence: {Math.round(confidence)}%.
              This measures text recognition, not ingredient accuracy.
            </p>
          )}

          <button
            type="button"
            className="primary-button full-button"
            onClick={analyse}
            disabled={!text.trim()}
          >
            Analyse ingredients
          </button>
        </section>
      )}

      {analysed && (
        <section className="product-result">
          <p className="eyebrow">PERSONALISED SCREENING</p>
          <h2>Your food report</h2>

          <div className="nutrition-panel">
            <h3>Nutrition breakdown</h3>

            {nutritionAssessment.detected ? (
              <>
                {nutritionAssessment.servingSize && (
                  <p className="nutrition-serving">
                    Serving size: {nutritionAssessment.servingSize.value}
                    {nutritionAssessment.servingSize.unit}
                  </p>
                )}

                {nutritionAssessment.nutrients.energy && (
                  <div className="nutrition-energy">
                    <strong>Energy</strong>
                    <span>
                      {nutritionAssessment.nutrients.energy.values
                        .map((item) => `${item.value} ${item.unit}`)
                        .join(' / ')}
                    </span>
                    <small>
                      {nutritionAssessment.nutrients.energy.basis.replaceAll('_', ' ')}
                    </small>
                  </div>
                )}

                <div className="nutrition-grid">
                  {[
                    ['carbohydrates', 'Carbohydrates'],
                    ['sugars', 'Total sugars'],
                    ['protein', 'Protein'],
                    ['totalFat', 'Total fat'],
                    ['saturatedFat', 'Saturated fat'],
                    ['fibre', 'Fibre'],
                    ['sodium', 'Sodium'],
                    ['salt', 'Salt'],
                  ].map(([key, label]) => {
                    const item = nutritionAssessment.nutrients[key]
                    if (!item) return null

                    return (
                      <div className="nutrition-item" key={key}>
                        <span>{label}</span>
                        <strong>{item.value} {item.unit}</strong>
                        <small>{item.basis.replaceAll('_', ' ')}</small>
                      </div>
                    )
                  })}
                </div>

                {nutritionAssessment.warnings.map((warning) => (
                  <p className="nutrition-warning" key={warning}>
                    {warning}
                  </p>
                ))}
              </>
            ) : (
              <p className="nutrition-warning">
                No recognisable nutrition values were extracted.
                Photograph the nutrition panel separately or enter its
                text manually. Do not assume missing values are zero.
              </p>
            )}

            <p className="nutrition-disclaimer">
              {nutritionAssessment.limitation}
            </p>
          </div>

          {personalisedNutrition.profileConsidered && (
            <div className="verification-note">
              <strong>Personalised nutrition considerations</strong>

              {personalisedNutrition.findings.length > 0 ? (
                personalisedNutrition.findings.map((item) => (
                  <div key={item.nutrient}>
                    <p>
                      <strong>{item.label}</strong>
                    </p>

                    <p>
                      Relevant to: {item.reasons.join('; ')}
                    </p>

                    <p>
                      Evidence status: {item.status.replaceAll('_', ' ')}
                    </p>

                    {item.measurements.length > 0 && (
                      <ul>
                        {item.measurements.map((measurement, index) => (
                          <li key={`${item.nutrient}-${index}`}>
                            {measurement.value} {measurement.unit}
                            {' — '}
                            {measurement.basis.replaceAll('_', ' ')}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))
              ) : (
                <p>No specific nutrient measurements are available for the selected profile.</p>
              )}

              {personalisedNutrition.specialGuidance.map((guidance, index) => (
                <p key={index}>{guidance}</p>
              ))}

              <p>{personalisedNutrition.limitation}</p>
            </div>
          )}

          {allergies.length > 0 && (
            <div className="verification-note">
              <strong>Specific allergen screening</strong>
              <p>
                Possible matches in extracted label text. This screening
                cannot establish whether a product is safe.
              </p>

              {allergenAssessment.findings.map((finding) => (
                <div key={finding.allergen}>
                  <p>
                    <strong>{finding.allergen}:</strong>{' '}
                    {finding.status === 'potential_match'
                      ? 'Potential match found'
                      : finding.status === 'not_detected'
                        ? 'No match detected'
                        : 'Not assessed'}
                  </p>

                  {finding.matches.length > 0 && (
                    <p>Matching terms: {finding.matches.join(', ')}</p>
                  )}

                  {finding.evidenceTypes.length > 0 && (
                    <p>
                      Evidence: {finding.evidenceTypes.map((type) => {
                        if (type === 'precautionary_statement') return 'Precautionary statement'
                        if (type === 'allergen_declaration') return 'Allergen declaration'
                        return 'Ingredient or label text'
                      }).join(', ')}
                    </p>
                  )}

                  <p>{finding.detail}</p>
                </div>
              ))}

              <p>{allergenAssessment.limitation}</p>
            </div>
          )}


          {!restrictions.length && !conditions.length && !allergies.length && !goals.length && (
            <div className="verification-note">
              <strong>No health profile selected</strong>
              <p>
                Add your relevant conditions and dietary preferences
                to receive a personalised screening.
              </p>
            </div>
          )}

          {findings.length > 0 ? (
            findings.map((finding, index) => (
              <div className="verification-note" key={index}>
                <strong>{finding.title}</strong>
                <p>{finding.detail}</p>

                <p>
                  <strong>Terms found:</strong> {finding.matches.join(', ')}
                </p>

                <p>
                  <strong>Where found:</strong>{' '}
                  {finding.evidenceTypes.map((type) => {
                    if (type === 'precautionary_statement') {
                      return 'Precautionary statement'
                    }

                    if (type === 'allergen_declaration') {
                      return 'Allergen declaration'
                    }

                    return 'Label text'
                  }).join(', ')}
                </p>
              </div>
            ))
          ) : (
            <div className="verification-note">
              <strong>No matching terms identified</strong>
              <p>
                This limited screening did not identify a matching term.
                It does not establish that the product is suitable for you.
              </p>
            </div>
          )}

          {hasDiabetes && (
            <div className="verification-note">
              <strong>Nutrition panel required</strong>
              <p>
                Ingredient names alone cannot determine carbohydrate or
                sugar content. Review total carbohydrates, sugars,
                serving size and the full nutrition panel.
              </p>
            </div>
          )}

          {hasKidneyDisease && (
            <div className="verification-note">
              <strong>Individual dietary guidance needed</strong>
              <p>
                Kidney-related dietary requirements vary. This screening
                cannot determine whether this product is suitable.
              </p>
            </div>
          )}

          <p className="disclaimer">
            This is an early ingredient screening, not a medical assessment.
            OCR can miss or misread text. Allergy and coeliac safety require
            checking the full allergen declaration and possible cross-contact.
          </p>
        </section>
      )}
    </div>
  )
})

export default IngredientScanner
