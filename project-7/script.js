// Audio pattern adapted from Classes/in-class-03/script.js.
// ===== Settings =====

// Alphabet → note, in pitch order (low → high)
var keys = [
  { letter: "v", note: "C3" }, { letter: "b", note: "D3" }, { letter: "g", note: "E3" },
  { letter: "p", note: "F3" }, { letter: "w", note: "G3" }, { letter: "f", note: "A3" },
  { letter: "y", note: "B3" },
  { letter: "s", note: "C4" }, { letter: "d", note: "D4" }, { letter: "e", note: "E4" },
  { letter: "h", note: "F4" }, { letter: "i", note: "G4" }, { letter: "t", note: "A4" },
  { letter: "r", note: "B4" },
  { letter: "a", note: "C5" }, { letter: "n", note: "D5" }, { letter: "o", note: "E5" },
  { letter: "c", note: "F5" }, { letter: "u", note: "G5" }, { letter: "l", note: "A5" },
  { letter: "m", note: "B5" },
  { letter: "k", note: "C6" }, { letter: "j", note: "D6" }, { letter: "x", note: "E6" },
  { letter: "q", note: "F6" }, { letter: "z", note: "G6" }
];

var VOLUME = 0.6;          // 0 ~ 1
var LETTER_TIME = 0.25;    // seconds per letter
var SHORT_REST = 0.18;     // space, punctuation
var LONG_REST = 0.6;       // new line
var PUNCTUATION = ".,!?;:'\"-()";


// ===== Selecting HTML Elements =====
var diary = document.querySelector("#diary");
var cover = document.querySelector("#cover");
var writing = document.querySelector("#writing");
var diaryText = document.querySelector("#diary-text");
var playButton = document.querySelector("#play-button");
var piano = document.querySelector("#piano");
var nowPlaying = document.querySelector("#now-playing");

var sounds = {};        // note → Audio
var keyButtons = {};    // note → key button
var letterToNote = {};  // "a" → "C5"
var noteToLetter = {};  // "C5" → "a"
var allNotes = [];      // every note on the piano
var keyTimers = {};     // highlight timer for each piano key


// ===== 1. Open the diary =====
cover.addEventListener("click", function () {
  diary.classList.add("is-open");
  writing.inert = false;
  diaryText.focus();
});


// ===== 2. Make the piano =====
var row;

for (let i = 0; i < keys.length; i++) {
  let key = keys[i];
  letterToNote[key.letter] = key.note;
  noteToLetter[key.note] = key.letter;

  // start a new row at every C (one row = one octave)
  if (key.note[0] === "C") {
    row = document.createElement("div");
    row.classList.add("octave");
    piano.appendChild(row);
  }

  let wrap = document.createElement("div");
  wrap.classList.add("key-wrap");

  // white key: letter + note name
  let whiteKey = document.createElement("button");
  whiteKey.type = "button";
  whiteKey.classList.add("key", "white-key");
  whiteKey.setAttribute("aria-label", key.letter.toUpperCase() + " " + key.note);

  let letterText = document.createElement("span");
  letterText.classList.add("key-letter");
  letterText.textContent = key.letter.toUpperCase();

  let noteText = document.createElement("span");
  noteText.classList.add("key-note");
  noteText.textContent = key.note;

  whiteKey.appendChild(letterText);
  whiteKey.appendChild(noteText);
  wrap.appendChild(whiteKey);
  addSound(key.note, whiteKey);

  // black key after C, D, F, G, A (not after the last key)
  if ("CDFGA".includes(key.note[0]) && i < keys.length - 1) {
    let blackNote = key.note[0] + "#" + key.note[1];   // "C#3"

    let blackKey = document.createElement("button");
    blackKey.type = "button";
    blackKey.classList.add("key", "black-key");
    blackKey.setAttribute("aria-label", blackNote);
    wrap.appendChild(blackKey);
    addSound(blackNote, blackKey);
  }

  row.appendChild(wrap);
}

// Load the sound file for a note and connect it to its key
function addSound(note, button) {
  // "C#3" → "audio/Cs3.mp3"
  let audio = new Audio("audio/" + note.replace("#", "s") + ".mp3");
  audio.volume = VOLUME;
  audio.preload = "auto";

  sounds[note] = audio;
  keyButtons[note] = button;
  allNotes.push(note);

  // Keep the diary ready for typing when a mouse clicks a piano key.
  button.addEventListener("pointerdown", function (event) {
    if (event.pointerType === "mouse") {
      event.preventDefault();
    }
  });

  button.addEventListener("click", function () {
    if (isPlaying) {
      stopPlayback();
    }
    playNote(note);
  });
}


// ===== 3. Play one note =====
function playNote(note) {
  let audio = sounds[note];
  audio.currentTime = 0;   // start again from the beginning
  audio.play().catch(function (error) {
    if (error.name !== "AbortError") {
      console.warn("Could not play " + note + ". Check the audio folder.", error);
    }
  });

  lightUpKey(note);
  showNowPlaying(note);
}

function playLetter(character) {
  let note = letterToNote[character.toLowerCase()];   // A and a → same note
  if (note) {
    playNote(note);
  }
}

function lightUpKey(note) {
  let button = keyButtons[note];
  clearTimeout(keyTimers[note]);
  button.classList.add("is-active");
  keyTimers[note] = setTimeout(function () {
    button.classList.remove("is-active");
  }, 200);
}

function showNowPlaying(note) {
  let letter = noteToLetter[note];
  if (letter) {
    nowPlaying.textContent = letter.toUpperCase() + " · " + note;
  } else {
    nowPlaying.textContent = note;   // black keys have no letter
  }
}

function stopAllSounds() {
  for (let i = 0; i < allNotes.length; i++) {
    let audio = sounds[allNotes[i]];
    audio.pause();
    audio.currentTime = 0;
    clearTimeout(keyTimers[allNotes[i]]);
    keyButtons[allNotes[i]].classList.remove("is-active");
  }
}


// ===== 4. Typing =====
// "input" happens only when text really changes.
// Sound only for typed text (insertText): no sound for paste, Enter, Backspace,
// Delete, arrow keys, shortcuts, or Korean typing in progress (isComposing).
diaryText.addEventListener("input", function (event) {
  if (isPlaying) {
    stopPlayback();   // editing stops the playback
  }

  if (event.inputType === "insertText" && event.data && !event.isComposing) {
    playLetter(event.data.slice(-1));   // only the last character
  }
});


// ===== 5. Play the whole diary =====
var isPlaying = false;
var timer = null;
var playText = "";
var playIndex = 0;

function hasLetters(text) {
  for (let i = 0; i < text.length; i++) {
    if (letterToNote[text[i].toLowerCase()]) {
      return true;
    }
  }
  return false;
}

function startPlayback() {
  if (!hasLetters(diaryText.value)) {
    return;   // nothing to play
  }
  playText = diaryText.value;
  playIndex = 0;
  isPlaying = true;
  updateButton();
  playNextCharacter();
}

// Play one character, then wait and play the next one
function playNextCharacter() {
  if (!isPlaying) {
    return;
  }

  if (playIndex >= playText.length) {
    isPlaying = false;   // finished
    updateButton();
    return;
  }

  let character = playText[playIndex];
  playIndex = playIndex + 1;

  let waitTime = 0;   // other characters (Korean, numbers...) are skipped

  if (letterToNote[character.toLowerCase()]) {
    playLetter(character);
    waitTime = LETTER_TIME;
  } else if (character === "\n") {
    waitTime = LONG_REST;
  } else if (character === " " || PUNCTUATION.includes(character)) {
    waitTime = SHORT_REST;
  }

  timer = setTimeout(playNextCharacter, waitTime * 1000);
}

function stopPlayback() {
  clearTimeout(timer);   // cancel the next note
  isPlaying = false;
  stopAllSounds();
  updateButton();
}

function updateButton() {
  if (isPlaying) {
    playButton.textContent = "■ Stop";
    playButton.classList.add("is-playing");
  } else {
    playButton.textContent = "▶ Play";
    playButton.classList.remove("is-playing");
  }
}

playButton.addEventListener("click", function () {
  if (isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
});
