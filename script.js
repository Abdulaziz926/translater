// Elements
const enInput = document.getElementById('enInput')
const uzInput = document.getElementById('uzInput')

const toggleHistory = document.getElementById('toggleHistory')
const historyPanel = document.getElementById('historyPanel')
const historyList = document.getElementById('historyList')
const clearAllBtn = document.getElementById('clearAll')
const speakBtns = document.querySelectorAll('.speak')

// State
let history = JSON.parse(localStorage.getItem('tr_history') || '[]')
let lock = false // input loopni oldini olish
let lastSide = null // 'EN' yoki 'UZ' — Enter bosilganda ham ishlashi uchun
let debounceTimer = null // typing debounce

renderHistory()

/* ------------------- Helpers ------------------- */
function speak(text, lang) {
	if (!text) return
	const u = new SpeechSynthesisUtterance(text)
	u.lang = lang
	speechSynthesis.speak(u)
}

function pushHistory({ input, en, uz }) {
	history.unshift({ t: Date.now(), input, en: en || '', uz: uz || '' })
	if (history.length > 50) history.pop()
	localStorage.setItem('tr_history', JSON.stringify(history))
	renderHistory()
}

function renderHistory() {
	historyList.innerHTML = ''
	history.forEach((h, idx) => {
		const li = document.createElement('li')
		li.className = 'history-item'

		const meta = document.createElement('div')
		meta.className = 'h-meta'
		const enLine = h.en ? ` 🇬🇧 ${h.en}` : ''
		const uzLine = h.uz ? ` 🇺🇿 ${h.uz}` : ''
		meta.textContent = `${h.input} →${enLine}${
			uzLine ? (enLine ? ' |' : '') + uzLine : ''
		}`

		const actions = document.createElement('div')
		actions.className = 'h-actions'

		const restoreBtn = document.createElement('button')
		restoreBtn.className = 'btn-icon'
		restoreBtn.title = 'Qayta qo‘llash (inputga yuborish)'
		restoreBtn.textContent = '🔄'
		restoreBtn.onclick = () => {
			// Qaysi tarafga qaytarishni aniqlaymiz
			if (h.en && !h.uz) {
				enInput.value = h.en
				uzInput.value = ''
				lastSide = 'EN'
				translateFromEN()
			} else {
				uzInput.value = h.uz
				enInput.value = ''
				lastSide = 'UZ'
				translateFromUZ()
			}
		}

		const delBtn = document.createElement('button')
		delBtn.className = 'btn-icon'
		delBtn.title = 'Ushbu yozuvni o‘chirish'
		delBtn.textContent = '🗑️'
		delBtn.onclick = () => {
			history.splice(idx, 1)
			localStorage.setItem('tr_history', JSON.stringify(history))
			renderHistory()
		}

		actions.appendChild(restoreBtn)
		actions.appendChild(delBtn)
		li.appendChild(meta)
		li.appendChild(actions)
		historyList.appendChild(li)
	})
}

/* ------------------- Translation ------------------- */
async function translate(text, from, to) {
	if (!text.trim()) return ''
	const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(
		text
	)}&langpair=${from}|${to}`
	const res = await fetch(url)
	const data = await res.json()
	return data?.responseData?.translatedText || ''
}

async function translateFromEN(addToHistory = true) {
	const text = enInput.value.trim()
	if (!text) {
		if (!lock) uzInput.value = ''
		return
	}
	try {
		lock = true
		const translated = await translate(text, 'en', 'uz')
		uzInput.value = translated
		if (addToHistory) pushHistory({ input: text, en: '', uz: translated })
	} finally {
		lock = false
	}
}

async function translateFromUZ(addToHistory = true) {
	const text = uzInput.value.trim()
	if (!text) {
		if (!lock) enInput.value = ''
		return
	}
	try {
		lock = true
		const translated = await translate(text, 'uz', 'en')
		enInput.value = translated
		if (addToHistory) pushHistory({ input: text, en: translated, uz: '' })
	} finally {
		lock = false
	}
}

/* ------------------- Events ------------------- */
// Typing with debounce (tarjimani kechiktirib, tez-tez so‘rov yubormaslik)
function debounced(fn) {
	return function () {
		clearTimeout(debounceTimer)
		debounceTimer = setTimeout(() => fn(), 300)
	}
}

enInput.addEventListener('input', () => {
	if (lock) return
	lastSide = 'EN'
	uzInput.value = '' // boshqa box faqat tarjima bo‘lsin
	debounced(() => translateFromEN(false))()
})

uzInput.addEventListener('input', () => {
	if (lock) return
	lastSide = 'UZ'
	enInput.value = ''
	debounced(() => translateFromUZ(false))()
})

// Enter → translate (Shift+Enter newline)
;[enInput, uzInput].forEach(el => {
	el.addEventListener('keydown', e => {
		if (e.key === 'Enter' && !e.shiftKey) {
			e.preventDefault()
			if (el.id === 'enInput') {
				lastSide = 'EN'
				translateFromEN(true)
			} else {
				lastSide = 'UZ'
				translateFromUZ(true)
			}
		}
	})
})

// Speak buttons
speakBtns.forEach(btn => {
	btn.addEventListener('click', () => {
		const targetId = btn.getAttribute('data-target')
		const text = document.getElementById(targetId).value.trim()
		if (!text) return
		const lang = targetId === 'enInput' ? 'en-US' : 'uz-UZ'
		speak(text, lang)
	})
})

// History UI
toggleHistory.addEventListener('click', () => {
	historyPanel.classList.toggle('hidden')
})

clearAllBtn.addEventListener('click', () => {
	history = []
	localStorage.removeItem('tr_history')
	renderHistory()
})
