// ===== 설정값 =====

// 알파벳별 음
const NOTE_MAP = {
  a: 'C5', e: 'E4', i: 'G4', o: 'E5', u: 'G5',
  t: 'A4', n: 'D5', s: 'C4', h: 'F4', r: 'B4',
  d: 'D4', l: 'A5', c: 'F5', m: 'B5',
  v: 'C3', b: 'D3', g: 'E3', p: 'F3',
  w: 'G3', f: 'A3', y: 'B3',
  k: 'C6', j: 'D6', x: 'E6', q: 'F6', z: 'G6'
};

// 음량과 소리 길이
const VOLUME = 0.2;
const NOTE_LENGTH = 1.6;

// 재생 속도
const LETTER_TIME = 0.25;
const SHORT_REST = 0.18;
const LONG_REST = 0.6;
const PUNCTUATION = '.,!?;:\'"-()';


// ===== HTML 요소 =====
const diary = document.getElementById('diary');
const cover = document.getElementById('cover');
const paperStack = document.getElementById('paper-stack');
const diaryText = document.getElementById('diary-text');
const playButton = document.getElementById('play-button');


// ===== 1. 다이어리 열기 =====
cover.setAttribute('role', 'button');
cover.setAttribute('aria-label', '다이어리 열기');
cover.tabIndex = 0;

function openDiary() {
  diary.classList.add('is-open');
  paperStack.inert = false;
  cover.tabIndex = -1;
  diaryText.focus();
}

cover.addEventListener('click', openDiary, { once: true });

cover.addEventListener('keydown', function (event) {
  if (
    (event.key === 'Enter' || event.key === ' ') &&
    !diary.classList.contains('is-open')
  ) {
    event.preventDefault();
    openDiary();
  }
});


// ===== 2. 소리 만들기 =====
let audioContext = null;
let output = null;

function startAudio() {
  if (audioContext === null) {
    audioContext = new AudioContext();
    connectOutput();
  }

  if (audioContext.state === 'suspended') {
    audioContext.resume();
  }
}

function connectOutput() {
  output = audioContext.createGain();
  output.gain.value = VOLUME;
  output.connect(audioContext.destination);
}

document.addEventListener('pointerdown', startAudio);
document.addEventListener('keydown', startAudio);

// 음 이름을 주파수로 바꾸기
function noteToFrequency(note) {
  const steps = {
    C: 0,
    D: 2,
    E: 4,
    F: 5,
    G: 7,
    A: 9,
    B: 11
  };

  const octave = Number(note[1]);
  const number = (octave + 1) * 12 + steps[note[0]];

  return 440 * Math.pow(2, (number - 69) / 12);
}

function playTone(frequency) {
  const now = audioContext.currentTime;

  const layers = [
    { multiply: 1, volume: 0.6 },
    { multiply: 2, volume: 0.15 }
  ];

  for (const layer of layers) {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = 'sine';
    oscillator.frequency.value = frequency * layer.multiply;

    gain.gain.setValueAtTime(0.0001, now);

    gain.gain.exponentialRampToValueAtTime(
      layer.volume,
      now + 0.01
    );

    gain.gain.exponentialRampToValueAtTime(
      0.0001,
      now + NOTE_LENGTH
    );

    oscillator.connect(gain);
    gain.connect(output);

    oscillator.start(now);
    oscillator.stop(now + NOTE_LENGTH);
  }
}

function playLetter(character) {
  const note = NOTE_MAP[character.toLowerCase()];

  if (note) {
    startAudio();
    playTone(noteToFrequency(note));
  }
}

function stopAllSounds() {
  if (output === null) return;

  output.gain.setTargetAtTime(
    0,
    audioContext.currentTime,
    0.01
  );

  connectOutput();
}


// ===== 3. 타이핑 소리 =====
diaryText.addEventListener('input', function (event) {
  if (isPlaying) {
    stopPlayback();
  }

  if (
    event.inputType === 'insertText' &&
    event.data &&
    !event.isComposing
  ) {
    playLetter(event.data.slice(-1));
  }
});


// ===== 4. 전체 재생 =====
let isPlaying = false;
let timer = null;
let playText = '';
let playIndex = 0;

function hasLetters(text) {
  for (const character of text) {
    if (NOTE_MAP[character.toLowerCase()]) {
      return true;
    }
  }

  return false;
}

function startPlayback() {
  if (!hasLetters(diaryText.value)) {
    return;
  }

  startAudio();

  playText = diaryText.value;
  playIndex = 0;
  isPlaying = true;

  updateButton();
  playNextCharacter();
}

function playNextCharacter() {
  if (!isPlaying) return;

  if (playIndex >= playText.length) {
    isPlaying = false;
    updateButton();
    return;
  }

  const character = playText[playIndex];
  playIndex = playIndex + 1;

  let waitTime = 0;

  if (NOTE_MAP[character.toLowerCase()]) {
    playLetter(character);
    waitTime = LETTER_TIME;
  } else if (character === '\n') {
    waitTime = LONG_REST;
  } else if (
    character === ' ' ||
    PUNCTUATION.includes(character)
  ) {
    waitTime = SHORT_REST;
  }

  timer = setTimeout(
    playNextCharacter,
    waitTime * 1000
  );
}

function stopPlayback() {
  clearTimeout(timer);

  isPlaying = false;

  stopAllSounds();
  updateButton();
}

function updateButton() {
  if (isPlaying) {
    playButton.textContent = '■ Stop';
    playButton.classList.add('is-playing');
  } else {
    playButton.textContent = '▶ Play';
    playButton.classList.remove('is-playing');
  }
}

playButton.addEventListener('click', function () {
  if (isPlaying) {
    stopPlayback();
  } else {
    startPlayback();
  }
});
