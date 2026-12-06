package com.synapsr.komz.keyboard

import android.annotation.SuppressLint
import android.content.Context
import android.content.res.ColorStateList
import android.content.res.Configuration
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.graphics.drawable.RippleDrawable
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.util.TypedValue
import android.view.Gravity
import android.view.HapticFeedbackConstants
import android.view.MotionEvent
import android.view.View
import android.view.ViewOutlineProvider
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.annotation.DrawableRes
import androidx.core.content.res.ResourcesCompat
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.synapsr.komz.R
import kotlin.math.abs

enum class KeyboardUiPhase {
    MISSING_MODEL,
    MISSING_MIC_PERMISSION,
    READY,
    LOADING_MODEL,
    LISTENING,
    TRANSCRIBING
}

data class KeyboardUiState(
    val phase: KeyboardUiPhase = KeyboardUiPhase.READY,
    val modelBadge: String = "",
    val livePreview: String = "",
    val rmsLevel: Float = 0f,
    val errorHint: String? = null,
    val enterAction: SmartTextInsertion.EnterActionKind = SmartTextInsertion.EnterActionKind.NEWLINE
)

interface KeyboardCallbacks {
    fun onMicTap()
    fun onCancelTap()
    fun onOpenSetupInKomz()
    fun onSwitchKeyboard()
    fun onShowKeyboardPicker()
    fun onSpaceTap()
    fun onBackspace()
    fun onEnterAction()
}

/**
 * Clean, modern, light/dark adaptive Komz voice keyboard view (~272 dp content height).
 *
 * Designed for zero visual clutter, instant cold open, and responsive tactile feedback:
 * - Top bar: Komz logo + discrete `Hors ligne` pill + active model name + live status.
 * - Center zone: tactile mic button with voice-reactive audio bars & halo, live preview line,
 *   easy cancel (`✕`) during listening, or calm setup card when voice/mic is missing.
 * - Bottom bar: Globe (previous keyboard), Space, Backspace (with long-press repeat), dynamic Enter.
 */
@SuppressLint("ViewConstructor")
class KomzKeyboardView(
    context: Context,
    private val callbacks: KeyboardCallbacks
) : LinearLayout(context) {

    private val isDark: Boolean =
        (context.resources.configuration.uiMode and Configuration.UI_MODE_NIGHT_MASK) ==
            Configuration.UI_MODE_NIGHT_YES

    // Signature Komz palette (#0B4F4C / #118A80 / #5FD4C4) + crisp neutral surfaces
    private val colorBg = if (isDark) 0xFF141416.toInt() else 0xFFF5F6F7.toInt()
    private val colorTopDivider = if (isDark) 0xFF27272B.toInt() else 0xFFE6E8EB.toInt()
    private val colorCard = if (isDark) 0xFF1E1F22.toInt() else 0xFFFFFFFF.toInt()
    private val colorKeyBg = if (isDark) 0xFF27282C.toInt() else 0xFFFFFFFF.toInt()
    private val colorKeyAltBg = if (isDark) 0xFF202125.toInt() else 0xFFE9ECEF.toInt()
    private val colorKeyRipple = if (isDark) 0x33FFFFFF else 0x1F0B4F4C
    private val colorTextPrimary = if (isDark) 0xFFF8FAFC.toInt() else 0xFF0F172A.toInt()
    private val colorTextSecondary = if (isDark) 0xFFA1A1AA.toInt() else 0xFF64748B.toInt()
    private val colorTealDeep = 0xFF0B4F4C.toInt()
    private val colorTealMid = 0xFF118A80.toInt()
    private val colorTealLight = 0xFF5FD4C4.toInt()
    private val colorAccentSurface = if (isDark) 0xFF112D2B.toInt() else 0xFFE6F6F3.toInt()
    private val colorAccentText = if (isDark) colorTealLight else colorTealDeep
    private val colorRecordingDot = if (isDark) 0xFFFF6B6B.toInt() else 0xFFD9383E.toInt()
    private val colorCancelBg = if (isDark) 0xFF2C2D31.toInt() else 0xFFE8ECEF.toInt()
    private val colorOnBrand = Color.WHITE
    private val colorLightRipple = 0x44FFFFFF
    private val colorSoftRipple = 0x33FFFFFF

    private val fontRegular: Typeface? = runCatching {
        ResourcesCompat.getFont(context, R.font.allo_round0)
    }.getOrNull()

    private val fontSemiBold: Typeface = Typeface.create(fontRegular ?: Typeface.DEFAULT, Typeface.BOLD)
    private val fontNormal: Typeface = fontRegular ?: Typeface.DEFAULT

    private val mainHandler = Handler(Looper.getMainLooper())
    private var isBackspaceHeld = false
    private val backspaceRepeatRunnable = object : Runnable {
        override fun run() {
            if (!isBackspaceHeld) return
            performLightHaptic()
            callbacks.onBackspace()
            mainHandler.postDelayed(this, BACKSPACE_REPEAT_MS)
        }
    }

    // Top bar views
    private val modelNameView: TextView
    private val statusDotView: View
    private val statusTextView: TextView

    // Center voice views
    private val voiceZoneContainer: LinearLayout
    private val livePreviewText: TextView
    private val leftBarsView: VoiceBarsMeterView
    private val rightBarsView: VoiceBarsMeterView
    private val micHaloView: VoiceHaloRingView
    private val micButtonFrame: FrameLayout
    private val micIconView: ImageView
    private val micSpinner: ProgressBar
    private val cancelButton: FrameLayout

    // Center empty/setup views
    private val setupCardContainer: LinearLayout
    private val setupTitleView: TextView
    private val setupBodyView: TextView
    private val setupActionButton: TextView

    // Bottom bar views
    private val enterKeyFrame: FrameLayout
    private val enterKeyIcon: ImageView
    private val enterKeyLabel: TextView

    private var currentState: KeyboardUiState = KeyboardUiState()

    init {
        orientation = VERTICAL
        setBackgroundColor(colorBg)
        layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)

        // Subtle 1dp top separator
        addView(
            View(context).apply {
                setBackgroundColor(colorTopDivider)
            },
            LayoutParams(LayoutParams.MATCH_PARENT, dp(1))
        )

        // Content container (~272dp total comfortable keyboard height + system nav bar inset)
        val contentRoot = LinearLayout(context).apply {
            orientation = VERTICAL
            setPadding(dp(12), dp(10), dp(12), dp(10))
            minimumHeight = dp(268)
        }
        addView(contentRoot, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        // Respect navigation bar / gesture pill insets cleanly on Android 10–16
        ViewCompat.setOnApplyWindowInsetsListener(contentRoot) { v, insets ->
            val navBottom = insets.getInsets(WindowInsetsCompat.Type.navigationBars()).bottom
            v.setPadding(dp(12), dp(10), dp(12), dp(10) + navBottom)
            insets
        }

        // === 1. Top bar ===
        val topBar = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(dp(4), dp(0), dp(4), dp(6))
        }

        val logoView = ImageView(context).apply {
            setImageResource(R.drawable.ic_komz_brand_mark)
            scaleType = ImageView.ScaleType.CENTER_CROP
            clipToOutline = true
            outlineProvider = object : ViewOutlineProvider() {
                override fun getOutline(view: View, outline: android.graphics.Outline) {
                    outline.setRoundRect(0, 0, view.width, view.height, dp(6).toFloat())
                }
            }
        }
        topBar.addView(logoView, LayoutParams(dp(22), dp(22)))

        val brandName = TextView(context).apply {
            text = context.getString(R.string.main_app_name)
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(colorTextPrimary)
            setPadding(dp(7), 0, dp(8), 0)
        }
        topBar.addView(brandName, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))

        val offlinePill = TextView(context).apply {
            text = context.getString(R.string.main_offline_badge)
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 11f)
            setTextColor(colorAccentText)
            background = roundedDrawable(colorAccentSurface, dp(999).toFloat())
            setPadding(dp(8), dp(2), dp(8), dp(2))
        }
        topBar.addView(offlinePill, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))

        modelNameView = TextView(context).apply {
            typeface = fontNormal
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(colorTextSecondary)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(8), 0, dp(8), 0)
        }
        topBar.addView(
            modelNameView,
            LayoutParams(0, LayoutParams.WRAP_CONTENT, 1f)
        )

        val statusCluster = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
        }
        statusDotView = View(context).apply {
            background = circleDrawable(colorTealMid)
        }
        statusCluster.addView(
            statusDotView,
            LayoutParams(dp(7), dp(7)).apply { marginEnd = dp(5) }
        )
        statusTextView = TextView(context).apply {
            text = context.getString(R.string.ime_status_ready)
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 12f)
            setTextColor(colorTextSecondary)
            maxLines = 1
        }
        statusCluster.addView(statusTextView, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))
        topBar.addView(statusCluster, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))

        contentRoot.addView(topBar, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        // === 2. Center Zone (Voice controls OR calm setup card) ===
        val centerFrame = FrameLayout(context).apply {
            minimumHeight = dp(156)
        }

        // 2a. Voice dictation zone
        voiceZoneContainer = LinearLayout(context).apply {
            orientation = VERTICAL
            gravity = Gravity.CENTER
            setPadding(dp(4), dp(2), dp(4), dp(6))
        }

        livePreviewText = TextView(context).apply {
            typeface = fontNormal
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(colorTextSecondary)
            gravity = Gravity.CENTER
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.START
            setPadding(dp(12), dp(2), dp(12), dp(8))
            text = context.getString(R.string.ime_hint_tap_to_speak)
        }
        voiceZoneContainer.addView(
            livePreviewText,
            LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT).apply {
                height = dp(38)
            }
        )

        val micRow = FrameLayout(context).apply {
            clipChildren = false
            clipToPadding = false
        }

        val barsAndMicRow = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER
            clipChildren = false
            clipToPadding = false
        }

        leftBarsView = VoiceBarsMeterView(context, colorTealMid, colorTealLight, colorTopDivider, mirrored = true)
        barsAndMicRow.addView(leftBarsView, LayoutParams(dp(72), dp(42)).apply { marginEnd = dp(10) })

        val orbContainer = FrameLayout(context).apply {
            clipChildren = false
            clipToPadding = false
        }
        micHaloView = VoiceHaloRingView(context, colorTealMid, colorTealLight)
        orbContainer.addView(
            micHaloView,
            FrameLayout.LayoutParams(dp(106), dp(106), Gravity.CENTER)
        )

        micButtonFrame = FrameLayout(context).apply {
            background = rippleCircle(colorTealDeep, colorLightRipple)
            elevation = dp(4).toFloat()
            isClickable = true
            isFocusable = true
            contentDescription = context.getString(R.string.a11y_record_button_start)
            setOnClickListener {
                performLightHaptic()
                callbacks.onMicTap()
            }
        }
        micIconView = ImageView(context).apply {
            setImageResource(R.drawable.ic_ph_microphone_fill)
            imageTintList = ColorStateList.valueOf(colorOnBrand)
        }
        micButtonFrame.addView(
            micIconView,
            FrameLayout.LayoutParams(dp(30), dp(30), Gravity.CENTER)
        )
        micSpinner = ProgressBar(context).apply {
            isIndeterminate = true
            indeterminateTintList = ColorStateList.valueOf(colorOnBrand)
            visibility = View.GONE
        }
        micButtonFrame.addView(
            micSpinner,
            FrameLayout.LayoutParams(dp(28), dp(28), Gravity.CENTER)
        )

        orbContainer.addView(
            micButtonFrame,
            FrameLayout.LayoutParams(dp(74), dp(74), Gravity.CENTER)
        )
        barsAndMicRow.addView(orbContainer, LayoutParams(dp(106), dp(106)))

        rightBarsView = VoiceBarsMeterView(context, colorTealMid, colorTealLight, colorTopDivider, mirrored = false)
        barsAndMicRow.addView(rightBarsView, LayoutParams(dp(72), dp(42)).apply { marginStart = dp(10) })

        micRow.addView(
            barsAndMicRow,
            FrameLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER)
        )

        cancelButton = FrameLayout(context).apply {
            background = rippleCircle(colorCancelBg, colorKeyRipple)
            isClickable = true
            isFocusable = true
            visibility = View.GONE
            contentDescription = context.getString(R.string.ime_cancel_dictation)
            setOnClickListener {
                performLightHaptic()
                callbacks.onCancelTap()
            }
            addView(
                ImageView(context).apply {
                    setImageResource(R.drawable.ic_ph_x)
                    imageTintList = ColorStateList.valueOf(colorTextPrimary)
                },
                FrameLayout.LayoutParams(dp(20), dp(20), Gravity.CENTER)
            )
        }
        micRow.addView(
            cancelButton,
            FrameLayout.LayoutParams(dp(44), dp(44), Gravity.CENTER_VERTICAL or Gravity.END).apply {
                marginEnd = dp(8)
            }
        )

        voiceZoneContainer.addView(
            micRow,
            LayoutParams(LayoutParams.MATCH_PARENT, dp(108))
        )

        centerFrame.addView(
            voiceZoneContainer,
            FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        )

        // 2b. Empty / Setup required card
        setupCardContainer = LinearLayout(context).apply {
            orientation = VERTICAL
            gravity = Gravity.CENTER
            background = roundedDrawable(colorCard, dp(16).toFloat(), strokeColor = colorTopDivider, strokeWidthPx = dp(1))
            setPadding(dp(18), dp(16), dp(18), dp(16))
            visibility = View.GONE
        }

        setupTitleView = TextView(context).apply {
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 15f)
            setTextColor(colorTextPrimary)
            gravity = Gravity.CENTER
        }
        setupCardContainer.addView(setupTitleView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        setupBodyView = TextView(context).apply {
            typeface = fontNormal
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            setTextColor(colorTextSecondary)
            gravity = Gravity.CENTER
            setPadding(0, dp(4), 0, dp(12))
        }
        setupCardContainer.addView(setupBodyView, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        setupActionButton = TextView(context).apply {
            text = context.getString(R.string.ime_configure_in_komz)
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(colorOnBrand)
            gravity = Gravity.CENTER
            background = rippleRounded(colorTealDeep, colorSoftRipple, dp(999).toFloat())
            setPadding(dp(20), dp(10), dp(20), dp(10))
            isClickable = true
            isFocusable = true
            setOnClickListener {
                performLightHaptic()
                callbacks.onOpenSetupInKomz()
            }
        }
        setupCardContainer.addView(
            setupActionButton,
            LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
        )

        centerFrame.addView(
            setupCardContainer,
            FrameLayout.LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER).apply {
                setMargins(dp(4), dp(8), dp(4), dp(8))
            }
        )

        contentRoot.addView(centerFrame, LayoutParams(LayoutParams.MATCH_PARENT, dp(156)))

        // === 3. Bottom essential keys row ===
        val bottomRow = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(0, dp(6), 0, 0)
        }

        // Globe / previous keyboard key
        val globeKey = createIconKey(
            iconRes = R.drawable.ic_ph_globe,
            bgColor = colorKeyAltBg,
            tintColor = colorTextPrimary,
            desc = context.getString(R.string.ime_key_switch_keyboard)
        ).apply {
            setOnClickListener {
                performLightHaptic()
                callbacks.onSwitchKeyboard()
            }
            setOnLongClickListener {
                performLightHaptic()
                callbacks.onShowKeyboardPicker()
                true
            }
        }
        bottomRow.addView(
            globeKey,
            LayoutParams(dp(52), dp(46)).apply { marginEnd = dp(8) }
        )

        // Wide space key
        val spaceKey = TextView(context).apply {
            text = context.getString(R.string.ime_key_space)
            typeface = fontNormal
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 14f)
            setTextColor(colorTextSecondary)
            gravity = Gravity.CENTER
            background = rippleRounded(colorKeyBg, colorKeyRipple, dp(12).toFloat(), strokeColor = colorTopDivider)
            isClickable = true
            isFocusable = true
            contentDescription = context.getString(R.string.ime_key_space)
            setOnClickListener {
                performLightHaptic()
                callbacks.onSpaceTap()
            }
        }
        bottomRow.addView(
            spaceKey,
            LayoutParams(0, dp(46), 1f).apply { marginEnd = dp(8) }
        )

        // Backspace key (single tap + smooth repeat while held)
        val backspaceKey = createIconKey(
            iconRes = R.drawable.ic_ph_backspace,
            bgColor = colorKeyAltBg,
            tintColor = colorTextPrimary,
            desc = context.getString(R.string.ime_key_backspace)
        ).apply {
            setOnTouchListener { v, event ->
                when (event.actionMasked) {
                    MotionEvent.ACTION_DOWN -> {
                        v.isPressed = true
                        isBackspaceHeld = true
                        performLightHaptic()
                        callbacks.onBackspace()
                        mainHandler.removeCallbacks(backspaceRepeatRunnable)
                        mainHandler.postDelayed(backspaceRepeatRunnable, BACKSPACE_INITIAL_DELAY_MS)
                        true
                    }
                    MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                        v.isPressed = false
                        isBackspaceHeld = false
                        mainHandler.removeCallbacks(backspaceRepeatRunnable)
                        if (event.actionMasked == MotionEvent.ACTION_UP) {
                            v.performClick()
                        }
                        true
                    }
                    else -> false
                }
            }
        }
        bottomRow.addView(
            backspaceKey,
            LayoutParams(dp(56), dp(46)).apply { marginEnd = dp(8) }
        )

        // Enter / Action key
        enterKeyFrame = FrameLayout(context).apply {
            isClickable = true
            isFocusable = true
            setOnClickListener {
                performLightHaptic()
                callbacks.onEnterAction()
            }
        }
        val enterInner = LinearLayout(context).apply {
            orientation = HORIZONTAL
            gravity = Gravity.CENTER
            setPadding(dp(12), 0, dp(12), 0)
        }
        enterKeyIcon = ImageView(context).apply {
            setImageResource(R.drawable.ic_ph_arrow_elbow_down_left)
        }
        enterInner.addView(enterKeyIcon, LayoutParams(dp(18), dp(18)))
        enterKeyLabel = TextView(context).apply {
            typeface = fontSemiBold
            setTextSize(TypedValue.COMPLEX_UNIT_SP, 13f)
            maxLines = 1
            ellipsize = TextUtils.TruncateAt.END
            setPadding(dp(5), 0, 0, 0)
        }
        enterInner.addView(enterKeyLabel, LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT))
        enterKeyFrame.addView(
            enterInner,
            FrameLayout.LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT, Gravity.CENTER)
        )
        bottomRow.addView(
            enterKeyFrame,
            LayoutParams(LayoutParams.WRAP_CONTENT, dp(46)).apply {
                minimumWidth = dp(76)
            }
        )

        contentRoot.addView(bottomRow, LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT))

        render(currentState)
    }

    fun render(state: KeyboardUiState) {
        currentState = state

        modelNameView.text = state.modelBadge
        modelNameView.visibility = if (state.modelBadge.isNotBlank()) View.VISIBLE else View.GONE

        when (state.phase) {
            KeyboardUiPhase.MISSING_MODEL -> {
                voiceZoneContainer.visibility = View.GONE
                setupCardContainer.visibility = View.VISIBLE
                setupTitleView.text = context.getString(R.string.ime_missing_model_title)
                setupBodyView.text = context.getString(R.string.ime_missing_model_body)
                statusTextView.text = context.getString(R.string.ime_status_setup_needed)
                statusTextView.setTextColor(colorTextSecondary)
                statusDotView.background = circleDrawable(colorTextSecondary)
                leftBarsView.setActive(false, 0f)
                rightBarsView.setActive(false, 0f)
                micHaloView.setListening(false, 0f)
            }

            KeyboardUiPhase.MISSING_MIC_PERMISSION -> {
                voiceZoneContainer.visibility = View.GONE
                setupCardContainer.visibility = View.VISIBLE
                setupTitleView.text = context.getString(R.string.ime_missing_mic_title)
                setupBodyView.text = context.getString(R.string.ime_missing_mic_body)
                statusTextView.text = context.getString(R.string.ime_status_setup_needed)
                statusTextView.setTextColor(colorTextSecondary)
                statusDotView.background = circleDrawable(colorTextSecondary)
                leftBarsView.setActive(false, 0f)
                rightBarsView.setActive(false, 0f)
                micHaloView.setListening(false, 0f)
            }

            KeyboardUiPhase.READY -> {
                voiceZoneContainer.visibility = View.VISIBLE
                setupCardContainer.visibility = View.GONE
                statusTextView.text = context.getString(R.string.ime_status_ready)
                statusTextView.setTextColor(colorAccentText)
                statusDotView.background = circleDrawable(colorTealMid)
                livePreviewText.text = state.errorHint?.takeIf { it.isNotBlank() }
                    ?: context.getString(R.string.ime_hint_tap_to_speak)
                livePreviewText.setTextColor(
                    if (!state.errorHint.isNullOrBlank()) colorRecordingDot else colorTextSecondary
                )
                micButtonFrame.background = rippleCircle(colorTealDeep, colorLightRipple)
                micButtonFrame.isEnabled = true
                micButtonFrame.contentDescription = context.getString(R.string.a11y_record_button_start)
                micIconView.setImageResource(R.drawable.ic_ph_microphone_fill)
                micIconView.visibility = View.VISIBLE
                micSpinner.visibility = View.GONE
                cancelButton.visibility = View.GONE
                leftBarsView.setActive(false, 0f)
                rightBarsView.setActive(false, 0f)
                micHaloView.setListening(false, 0f)
            }

            KeyboardUiPhase.LOADING_MODEL -> {
                voiceZoneContainer.visibility = View.VISIBLE
                setupCardContainer.visibility = View.GONE
                statusTextView.text = context.getString(R.string.ime_status_transcribing)
                statusTextView.setTextColor(colorAccentText)
                statusDotView.background = circleDrawable(colorTealLight)
                livePreviewText.text = context.getString(R.string.packs_loading)
                livePreviewText.setTextColor(colorTextSecondary)
                micButtonFrame.background = rippleCircle(colorTealMid, colorLightRipple)
                micButtonFrame.isEnabled = false
                micButtonFrame.contentDescription = context.getString(R.string.packs_loading)
                micIconView.visibility = View.GONE
                micSpinner.visibility = View.VISIBLE
                cancelButton.visibility = View.VISIBLE
                leftBarsView.setActive(false, 0f)
                rightBarsView.setActive(false, 0f)
                micHaloView.setListening(false, 0f)
            }

            KeyboardUiPhase.LISTENING -> {
                voiceZoneContainer.visibility = View.VISIBLE
                setupCardContainer.visibility = View.GONE
                statusTextView.text = context.getString(R.string.ime_status_listening)
                statusTextView.setTextColor(colorRecordingDot)
                statusDotView.background = circleDrawable(colorRecordingDot)
                livePreviewText.text = state.livePreview.ifBlank {
                    context.getString(R.string.ime_hint_listening)
                }
                livePreviewText.setTextColor(
                    if (state.livePreview.isNotBlank()) colorTextPrimary else colorTextSecondary
                )
                micButtonFrame.background = rippleCircle(colorTealMid, colorLightRipple)
                micButtonFrame.isEnabled = true
                micButtonFrame.contentDescription = context.getString(R.string.a11y_record_button_stop)
                micIconView.setImageResource(R.drawable.ic_ph_check)
                micIconView.visibility = View.VISIBLE
                micSpinner.visibility = View.GONE
                cancelButton.visibility = View.VISIBLE
                leftBarsView.setActive(true, state.rmsLevel)
                rightBarsView.setActive(true, state.rmsLevel)
                micHaloView.setListening(true, state.rmsLevel)
            }

            KeyboardUiPhase.TRANSCRIBING -> {
                voiceZoneContainer.visibility = View.VISIBLE
                setupCardContainer.visibility = View.GONE
                statusTextView.text = context.getString(R.string.ime_status_transcribing)
                statusTextView.setTextColor(colorAccentText)
                statusDotView.background = circleDrawable(colorTealLight)
                livePreviewText.text = state.livePreview.ifBlank {
                    context.getString(R.string.ime_status_transcribing)
                }
                livePreviewText.setTextColor(colorTextPrimary)
                micButtonFrame.background = rippleCircle(colorTealDeep, colorLightRipple)
                micButtonFrame.isEnabled = false
                micButtonFrame.contentDescription = context.getString(R.string.a11y_record_button_processing)
                micIconView.visibility = View.GONE
                micSpinner.visibility = View.VISIBLE
                cancelButton.visibility = View.GONE
                leftBarsView.setActive(false, 0f)
                rightBarsView.setActive(false, 0f)
                micHaloView.setListening(false, 0f)
            }
        }

        updateEnterKey(state.enterAction)
    }

    fun updateAmplitude(rmsLevel: Float) {
        if (currentState.phase == KeyboardUiPhase.LISTENING) {
            leftBarsView.setActive(true, rmsLevel)
            rightBarsView.setActive(true, rmsLevel)
            micHaloView.setListening(true, rmsLevel)
        }
    }

    override fun onDetachedFromWindow() {
        isBackspaceHeld = false
        mainHandler.removeCallbacks(backspaceRepeatRunnable)
        super.onDetachedFromWindow()
    }

    private fun updateEnterKey(actionKind: SmartTextInsertion.EnterActionKind) {
        val isAccentAction = actionKind != SmartTextInsertion.EnterActionKind.NEWLINE
        val bg = if (isAccentAction) colorTealDeep else colorKeyAltBg
        val fg = if (isAccentAction) colorOnBrand else colorTextPrimary
        enterKeyFrame.background = rippleRounded(
            bg,
            if (isAccentAction) colorSoftRipple else colorKeyRipple,
            dp(12).toFloat()
        )
        enterKeyIcon.imageTintList = ColorStateList.valueOf(fg)
        enterKeyLabel.setTextColor(fg)

        when (actionKind) {
            SmartTextInsertion.EnterActionKind.SEND -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_paper_plane_right)
                enterKeyLabel.text = context.getString(R.string.ime_action_send)
                enterKeyLabel.visibility = View.VISIBLE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_send)
            }
            SmartTextInsertion.EnterActionKind.SEARCH -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_magnifying_glass)
                enterKeyLabel.text = context.getString(R.string.ime_action_search)
                enterKeyLabel.visibility = View.VISIBLE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_search)
            }
            SmartTextInsertion.EnterActionKind.GO -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_arrow_right)
                enterKeyLabel.text = context.getString(R.string.ime_action_go)
                enterKeyLabel.visibility = View.VISIBLE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_go)
            }
            SmartTextInsertion.EnterActionKind.NEXT -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_arrow_right)
                enterKeyLabel.text = context.getString(R.string.ime_action_next)
                enterKeyLabel.visibility = View.VISIBLE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_next)
            }
            SmartTextInsertion.EnterActionKind.DONE -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_check)
                enterKeyLabel.text = context.getString(R.string.ime_action_done)
                enterKeyLabel.visibility = View.VISIBLE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_done)
            }
            SmartTextInsertion.EnterActionKind.NEWLINE -> {
                enterKeyIcon.setImageResource(R.drawable.ic_ph_arrow_elbow_down_left)
                enterKeyLabel.visibility = View.GONE
                enterKeyFrame.contentDescription = context.getString(R.string.ime_action_enter)
            }
        }
    }

    private fun createIconKey(
        @DrawableRes iconRes: Int,
        bgColor: Int,
        tintColor: Int,
        desc: String
    ): FrameLayout = FrameLayout(context).apply {
        background = rippleRounded(bgColor, colorKeyRipple, dp(12).toFloat())
        isClickable = true
        isFocusable = true
        contentDescription = desc
        addView(
            ImageView(context).apply {
                setImageResource(iconRes)
                imageTintList = ColorStateList.valueOf(tintColor)
            },
            FrameLayout.LayoutParams(dp(21), dp(21), Gravity.CENTER)
        )
    }

    private fun performLightHaptic() {
        performHapticFeedback(HapticFeedbackConstants.KEYBOARD_TAP)
    }

    private fun dp(value: Int): Int =
        TypedValue.applyDimension(
            TypedValue.COMPLEX_UNIT_DIP,
            value.toFloat(),
            context.resources.displayMetrics
        ).toInt()

    private fun circleDrawable(fillColor: Int): GradientDrawable =
        GradientDrawable().apply {
            shape = GradientDrawable.OVAL
            setColor(fillColor)
        }

    private fun roundedDrawable(
        fillColor: Int,
        radiusPx: Float,
        strokeColor: Int? = null,
        strokeWidthPx: Int = 0
    ): GradientDrawable = GradientDrawable().apply {
        shape = GradientDrawable.RECTANGLE
        cornerRadius = radiusPx
        setColor(fillColor)
        if (strokeColor != null && strokeWidthPx > 0) {
            setStroke(strokeWidthPx, strokeColor)
        }
    }

    private fun rippleCircle(fillColor: Int, rippleColor: Int): RippleDrawable =
        RippleDrawable(
            ColorStateList.valueOf(rippleColor),
            circleDrawable(fillColor),
            circleDrawable(Color.WHITE)
        )

    private fun rippleRounded(
        fillColor: Int,
        rippleColor: Int,
        radiusPx: Float,
        strokeColor: Int? = null
    ): RippleDrawable = RippleDrawable(
        ColorStateList.valueOf(rippleColor),
        roundedDrawable(fillColor, radiusPx, strokeColor, if (strokeColor != null) dp(1) else 0),
        roundedDrawable(Color.WHITE, radiusPx)
    )

    companion object {
        private const val BACKSPACE_INITIAL_DELAY_MS = 380L
        private const val BACKSPACE_REPEAT_MS = 55L
    }
}

/**
 * Soft pulsing concentric halo ring around the keyboard mic orb that responds smoothly to live
 * voice amplitude (`AudioRecord` RMS).
 */
@SuppressLint("ViewConstructor")
private class VoiceHaloRingView(
    context: Context,
    private val ringColor: Int,
    private val highlightColor: Int
) : View(context) {

    private var active = false
    private var smoothedLevel = 0f

    private val outerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }
    private val innerPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }

    fun setListening(listening: Boolean, level: Float) {
        active = listening
        val target = if (listening) level.coerceIn(0f, 1f) else 0f
        smoothedLevel = if (listening) {
            smoothedLevel * 0.55f + target * 0.45f
        } else {
            0f
        }
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val cx = width / 2f
        val cy = height / 2f
        val maxRadius = minOf(cx, cy)
        if (!active) {
            outerPaint.color = ringColor
            outerPaint.alpha = 24
            canvas.drawCircle(cx, cy, maxRadius * 0.80f, outerPaint)
            return
        }

        val outerRadius = maxRadius * (0.80f + smoothedLevel * 0.20f)
        val innerRadius = maxRadius * (0.74f + smoothedLevel * 0.14f)

        outerPaint.color = highlightColor
        outerPaint.alpha = (46 + (smoothedLevel * 60).toInt()).coerceIn(36, 120)
        canvas.drawCircle(cx, cy, outerRadius, outerPaint)

        innerPaint.color = ringColor
        innerPaint.alpha = (64 + (smoothedLevel * 68).toInt()).coerceIn(52, 140)
        canvas.drawCircle(cx, cy, innerRadius, innerPaint)
    }
}

/**
 * 5-bar symmetrical voice meter flanking the keyboard mic orb, animating smoothly with real mic RMS.
 */
@SuppressLint("ViewConstructor")
private class VoiceBarsMeterView(
    context: Context,
    private val activeColor: Int,
    private val peakColor: Int,
    private val idleColor: Int,
    private val mirrored: Boolean
) : View(context) {

    private val barCount = 5
    private var active = false
    private var smoothedLevel = 0f
    private var phaseTick = 0
    private val rect = RectF()
    private val paint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.FILL
    }

    fun setActive(listening: Boolean, level: Float) {
        active = listening
        val clamped = level.coerceIn(0f, 1f)
        smoothedLevel = if (listening) {
            smoothedLevel * 0.5f + clamped * 0.5f
        } else {
            0f
        }
        if (listening) phaseTick = (phaseTick + 1) % 360
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        if (width <= 0 || height <= 0) return

        val gap = width * 0.11f
        val barWidth = (width - gap * (barCount - 1)) / barCount
        val centerY = height / 2f
        val radius = barWidth / 2f

        for (index in 0 until barCount) {
            // Closer to the mic orb -> taller envelope
            val logicalIndex = if (mirrored) index else (barCount - 1 - index)
            val envelope = 0.42f + (logicalIndex.toFloat() / (barCount - 1)) * 0.58f
            val organic = if (active) {
                0.82f + 0.18f * abs(kotlin.math.sin((phaseTick * 0.25 + index * 1.1)).toFloat())
            } else {
                1f
            }
            val fraction = if (active) {
                (0.22f + smoothedLevel * 0.78f * envelope * organic).coerceIn(0.20f, 1f)
            } else {
                0.20f * envelope
            }

            val barHeight = maxOf(barWidth, height * fraction)
            val left = index * (barWidth + gap)
            rect.set(left, centerY - barHeight / 2f, left + barWidth, centerY + barHeight / 2f)

            paint.color = when {
                !active -> idleColor
                smoothedLevel > 0.45f && logicalIndex >= 3 -> peakColor
                else -> activeColor
            }
            paint.alpha = if (active) 230 else 120
            canvas.drawRoundRect(rect, radius, radius, paint)
        }
    }
}
